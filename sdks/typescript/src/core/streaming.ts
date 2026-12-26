/**
 * Server-sent events (specs/19 §9) with `Last-Event-ID` resume (specs/26 §3, §2.2).
 *
 * `SSEDecoder` follows the WHATWG event-stream parsing rules: lines end in CRLF, LF or CR (also when split across
 * chunks); `:` lines are comments; `data` lines join with `\n`; a blank line dispatches; an event left unterminated
 * when the stream ends is discarded. `EventStream` reads a `ReadableStream` body, reconnects after a dropped
 * connection sending the last seen event id, waits the server's `retry:` value when one was sent (else the jittered
 * backoff), and gives up with `APIConnectionError` after `maxRetries` consecutive failures (a received event resets
 * the count). A clean server close ends the iteration; a non-2xx opening answer throws its `APIError`.
 */
import { APIConnectionError } from "../errors.js";
import type { Runtime } from "../internal.js";
import { backoffDelay } from "./transport.js";

/** One dispatched event; `id` is the stream's last event id when it was dispatched. */
export class ServerSentEvent {
  readonly event: string;
  readonly data: string;
  readonly id: string | null;
  readonly retry: number | null;

  constructor(fields: { event: string; data: string; id: string | null; retry: number | null }) {
    this.event = fields.event;
    this.data = fields.data;
    this.id = fields.id;
    this.retry = fields.retry;
  }

  /** `data` decoded as JSON. */
  json(): unknown {
    return JSON.parse(this.data) as unknown;
  }
}

const DIGITS = /^\d+$/;

/** `[index, width]` of the first line terminator; a CR at the very end waits for a possible LF. */
function lineEnd(buffer: string): [number, number] | null {
  for (let index = 0; index < buffer.length; index += 1) {
    const char = buffer[index];
    if (char === "\n") {
      return [index, 1];
    }
    if (char === "\r") {
      if (index + 1 === buffer.length) {
        return null;
      }
      return [index, buffer[index + 1] === "\n" ? 2 : 1];
    }
  }
  return null;
}

/** Incremental decoder: `feed` text chunks, collect the events they complete. */
export class SSEDecoder {
  lastEventId: string | null;
  retry: number | null = null;
  #buffer = "";
  #data: string[] = [];
  #event = "";

  constructor(lastEventId: string | null = null) {
    this.lastEventId = lastEventId;
  }

  /** Events completed by `chunk`. */
  feed(chunk: string): ServerSentEvent[] {
    this.#buffer += chunk;
    const events: ServerSentEvent[] = [];
    for (let cut = lineEnd(this.#buffer); cut !== null; cut = lineEnd(this.#buffer)) {
      const [end, width] = cut;
      const line = this.#buffer.slice(0, end);
      this.#buffer = this.#buffer.slice(end + width);
      const event = this.#process(line);
      if (event !== null) {
        events.push(event);
      }
    }
    return events;
  }

  #process(line: string): ServerSentEvent | null {
    if (line === "") {
      return this.#dispatch();
    }
    if (line.startsWith(":")) {
      return null;
    }
    const colon = line.indexOf(":");
    const name = colon === -1 ? line : line.slice(0, colon);
    const raw = colon === -1 ? "" : line.slice(colon + 1);
    this.#apply(name, raw.startsWith(" ") ? raw.slice(1) : raw);
    return null;
  }

  #apply(name: string, value: string): void {
    if (name === "data") {
      this.#data.push(value);
    } else if (name === "event") {
      this.#event = value;
    } else if (name === "id" && !value.includes("\0")) {
      this.lastEventId = value;
    } else if (name === "retry" && DIGITS.test(value)) {
      this.retry = Number(value);
    }
  }

  #dispatch(): ServerSentEvent | null {
    const data = this.#data;
    const event = this.#event;
    this.#data = [];
    this.#event = "";
    if (data.length === 0) {
      return null;
    }
    return new ServerSentEvent({
      event: event === "" ? "message" : event,
      data: data.join("\n"),
      id: this.lastEventId,
      retry: this.retry,
    });
  }
}

/** A failure while reading an open body (connection reset, aborted socket); triggers a reconnect. */
class StreamDropped extends Error {}

async function read(
  reader: ReadableStreamDefaultReader<Uint8Array>,
): Promise<ReadableStreamReadResult<Uint8Array>> {
  try {
    return await reader.read();
  } catch (error) {
    throw new StreamDropped("Event stream connection dropped", { cause: error });
  }
}

/** Open the stream with these extra headers (`Last-Event-ID`); resolves with the 2xx response. */
export type OpenStream = (
  headers: Record<string, string>,
  signal: AbortSignal,
) => Promise<Response>;

export interface EventStreamOptions {
  maxRetries: number;
  runtime: Pick<Runtime, "sleep" | "random">;
  lastEventId?: string | null;
  /** Aborting it stops the stream; the iteration then rejects with the signal's reason. */
  signal?: AbortSignal | undefined;
}

/** `for await` over mapped events; reconnects transparently with `Last-Event-ID`. */
export class EventStream<T> implements AsyncIterable<T> {
  readonly #open: OpenStream;
  readonly #map: (event: ServerSentEvent) => T;
  readonly #maxRetries: number;
  readonly #runtime: Pick<Runtime, "sleep" | "random">;
  readonly #controller = new AbortController();
  readonly #caller: AbortSignal | undefined;
  #lastEventId: string | null;
  #retryMs: number | null = null;
  #failures = 0;

  constructor(open: OpenStream, map: (event: ServerSentEvent) => T, options: EventStreamOptions) {
    this.#open = open;
    this.#map = map;
    this.#maxRetries = options.maxRetries;
    this.#runtime = options.runtime;
    this.#lastEventId = options.lastEventId ?? null;
    this.#caller = options.signal;
    if (this.#caller?.aborted === true) {
      this.#controller.abort(this.#caller.reason);
    }
    this.#caller?.addEventListener(
      "abort",
      () => {
        this.#controller.abort(this.#caller?.reason);
      },
      { once: true },
    );
  }

  /** The id of the last event received (sent as `Last-Event-ID` on reconnect). */
  get lastEventId(): string | null {
    return this.#lastEventId;
  }

  /** Stop reading: the current connection is aborted and the iteration ends. */
  close(): void {
    this.#controller.abort();
  }

  async *[Symbol.asyncIterator](): AsyncGenerator<T, void, undefined> {
    for (;;) {
      try {
        yield* this.#readOnce();
        this.#throwIfCallerAborted();
        return;
      } catch (error) {
        this.#throwIfCallerAborted();
        if (this.#controller.signal.aborted) {
          return;
        }
        if (!(error instanceof APIConnectionError) && !(error instanceof StreamDropped)) {
          throw error;
        }
        await this.#runtime.sleep(this.#failed(error));
      }
    }
  }

  #throwIfCallerAborted(): void {
    this.#caller?.throwIfAborted();
  }

  async *#readOnce(): AsyncGenerator<T, void, undefined> {
    const headers: Record<string, string> = { "Cache-Control": "no-cache" };
    if (this.#lastEventId !== null) {
      headers["Last-Event-ID"] = this.#lastEventId;
    }
    const response = await this.#open(headers, this.#controller.signal);
    if (response.body === null) {
      return;
    }
    const signal = this.#controller.signal;
    const reader = response.body.getReader();
    const stop = (): void => {
      reader.cancel().catch(() => undefined);
    };
    signal.addEventListener("abort", stop, { once: true });
    const text = new TextDecoder();
    const decoder = new SSEDecoder(this.#lastEventId);
    try {
      for (let chunk = await read(reader); !chunk.done; chunk = await read(reader)) {
        for (const event of decoder.feed(text.decode(chunk.value, { stream: true }))) {
          if (signal.aborted) {
            return;
          }
          this.#received(event);
          yield this.#map(event);
        }
      }
    } finally {
      signal.removeEventListener("abort", stop);
      reader.releaseLock();
      await response.body.cancel().catch(() => undefined);
    }
  }

  #received(event: ServerSentEvent): void {
    this.#failures = 0;
    if (event.id !== null) {
      this.#lastEventId = event.id;
    }
    if (event.retry !== null) {
      this.#retryMs = event.retry;
    }
  }

  /** The delay before reconnecting; throws `APIConnectionError` past `maxRetries`. */
  #failed(error: unknown): number {
    this.#failures += 1;
    if (this.#failures > this.#maxRetries) {
      throw new APIConnectionError(`Event stream dropped ${this.#failures} times in a row`, {
        cause: error,
      });
    }
    return this.#retryMs ?? backoffDelay(this.#failures - 1, this.#runtime.random);
  }
}
