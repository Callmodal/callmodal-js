import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { SSEDecoder } from "../src/core/streaming.js";
import {
  APIConnectionError,
  EventStream,
  NotFoundError,
  type ServerSentEvent,
} from "../src/index.js";
import { BASE_URL, server, sseResponse, testProbe } from "./helpers.js";

const encoder = new TextEncoder();
const STREAM_PATH = `${BASE_URL}/v1/calls/c1/events/stream`;
const SPEC = { method: "GET", path: "/v1/calls/c1/events/stream" } as const;

function decodeAll(chunks: string[]): ServerSentEvent[] {
  const decoder = new SSEDecoder();
  return chunks.flatMap((chunk) => decoder.feed(chunk));
}

async function collect<T>(stream: AsyncIterable<T>): Promise<T[]> {
  const items: T[] = [];
  for await (const item of stream) {
    items.push(item);
  }
  return items;
}

describe("SSEDecoder", () => {
  it("handles CRLF split across chunks, CR-only lines, and multi-line data", () => {
    const decoder = new SSEDecoder();
    expect(decoder.feed("data: a\r").map((e) => e.data)).toEqual([]);
    expect(decoder.feed("\ndata: b\r\n\r").map((e) => e.data)).toEqual([]);
    expect(decoder.feed("\nevent: x\rdata: c\r\r").map((e) => e.data)).toEqual(["a\nb"]);
    // the trailing CR waits: it may be the first half of a CRLF
    const events = decoder.feed("data: d\n\n");
    expect(events.map((e) => [e.event, e.data])).toEqual([
      ["x", "c"],
      ["message", "d"],
    ]);
  });

  it("skips comments, keeps id and retry, ignores ids with NUL and non-digit retry", () => {
    const events = decodeAll([
      ": keep-alive\n\n",
      'id: 7\nretry: 1500\ndata: {"n":1}\n\n',
      "id: bad\0id\nretry: soon\ndata:no-space\n\n",
      "data\n\n",
    ]);
    expect(events).toHaveLength(3);
    expect(events[0]).toMatchObject({ id: "7", retry: 1500, data: '{"n":1}' });
    expect(events[0]?.json()).toEqual({ n: 1 });
    expect(events[1]).toMatchObject({ id: "7", retry: 1500, data: "no-space" });
    expect(events[2]?.data).toBe("");
  });

  it("discards an event left unterminated and dispatches nothing for empty blocks", () => {
    const decoder = new SSEDecoder("3");
    expect(decoder.feed("event: only\n\n")).toEqual([]);
    expect(decoder.feed("data: tail")).toEqual([]);
    expect(decoder.lastEventId).toBe("3");
  });
});

describe("EventStream", () => {
  it("resumes with Last-Event-ID after a drop and waits the server retry", async () => {
    const lastIds: (string | null)[] = [];
    const accepts: (string | null)[] = [];
    server.use(
      http.get(STREAM_PATH, ({ request }) => {
        lastIds.push(request.headers.get("Last-Event-ID"));
        accepts.push(request.headers.get("Accept"));
        return lastIds.length === 1
          ? sseResponse(
              ["retry: 250\n", "id: 1\ndata: one\n\n", "id: 2\ndata: two\n\n", "id: 3\nda"],
              true,
            )
          : sseResponse(["id: 3\nevent: done\ndata: three\n\n"]);
      }),
    );
    const { probe, sleeps } = testProbe();
    const stream = probe.events(SPEC, (e) => `${e.event}:${e.data}`);
    expect(stream).toBeInstanceOf(EventStream);
    await expect(collect(stream)).resolves.toEqual(["message:one", "message:two", "done:three"]);
    expect(lastIds).toEqual([null, "2"]);
    expect(accepts).toEqual(["text/event-stream", "text/event-stream"]);
    expect(sleeps).toEqual([250]);
    expect(stream.lastEventId).toBe("3");
  });

  it("starts from a given lastEventId and backs off without a server retry", async () => {
    const lastIds: (string | null)[] = [];
    server.use(
      http.get(STREAM_PATH, ({ request }) => {
        lastIds.push(request.headers.get("Last-Event-ID"));
        return lastIds.length === 1 ? sseResponse([], true) : sseResponse(["data: x\n\n"]);
      }),
    );
    const { probe, sleeps } = testProbe({}, 1);
    const events = await collect(probe.events(SPEC, (e) => e.data, { lastEventId: "41" }));
    expect(events).toEqual(["x"]);
    expect(lastIds).toEqual(["41", "41"]);
    expect(sleeps).toEqual([500]);
  });

  it("gives up after maxRetries consecutive drops", async () => {
    let opens = 0;
    server.use(
      http.get(STREAM_PATH, () => {
        opens += 1;
        return sseResponse([": ping\n\n"], true);
      }),
    );
    const { probe } = testProbe({ maxRetries: 2 });
    const error = await collect(probe.events(SPEC, (e) => e.data)).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(APIConnectionError);
    expect(error).toMatchObject({ message: "Event stream dropped 3 times in a row" });
    expect(opens).toBe(3);
  });

  it("counts a connection failure on open as a drop", async () => {
    let opens = 0;
    server.use(
      http.get(STREAM_PATH, () => {
        opens += 1;
        return opens === 1 ? HttpResponse.error() : sseResponse(["data: ok\n\n"]);
      }),
    );
    const { probe } = testProbe({ maxRetries: 0 });
    await expect(collect(probe.events(SPEC, (e) => e.data))).rejects.toBeInstanceOf(
      APIConnectionError,
    );
    const { probe: patient } = testProbe({ maxRetries: 1 });
    opens = 0;
    await expect(collect(patient.events(SPEC, (e) => e.data))).resolves.toEqual(["ok"]);
  });

  it("throws the mapped error of a non-2xx opening answer without reconnecting", async () => {
    let opens = 0;
    server.use(
      http.get(STREAM_PATH, () => {
        opens += 1;
        return HttpResponse.json(
          { data: null, errors: [{ error: "NOT_FOUND", message: "No call." }] },
          { status: 404 },
        );
      }),
    );
    const { probe } = testProbe();
    await expect(collect(probe.events(SPEC, (e) => e.data))).rejects.toBeInstanceOf(NotFoundError);
    expect(opens).toBe(1);
  });

  it("does not reconnect when the mapper throws", async () => {
    let opens = 0;
    server.use(
      http.get(STREAM_PATH, () => {
        opens += 1;
        return sseResponse(["data: not json\n\n"]);
      }),
    );
    const { probe } = testProbe();
    await expect(collect(probe.events(SPEC, (e) => e.json()))).rejects.toBeInstanceOf(SyntaxError);
    expect(opens).toBe(1);
  });

  it("ends quietly on close() and on an empty body", async () => {
    server.use(http.get(STREAM_PATH, () => sseResponse(["data: 1\n\ndata: 2\n\n", "data: 3\n\n"])));
    const { probe } = testProbe();
    const stream = probe.events(SPEC, (e) => e.data);
    const seen: string[] = [];
    for await (const item of stream) {
      seen.push(item);
      stream.close();
    }
    expect(seen).toEqual(["1"]);
    expect(await collect(stream)).toEqual([]);
    const empty = new EventStream(
      () => Promise.resolve(new Response(null)),
      (e) => e.data,
      {
        maxRetries: 0,
        runtime: { sleep: () => Promise.resolve(), random: () => 0 },
      },
    );
    await expect(collect(empty)).resolves.toEqual([]);
  });

  it("stops after a caller abort while waiting for data", async () => {
    const controller = new AbortController();
    server.use(
      http.get(
        STREAM_PATH,
        () =>
          new HttpResponse(
            new ReadableStream({
              start(c) {
                c.enqueue(encoder.encode("data: first\n\n"));
              },
            }),
            { headers: { "Content-Type": "text/event-stream" } },
          ),
      ),
    );
    const { probe } = testProbe();
    const stream = probe.events(SPEC, (e) => e.data, { signal: controller.signal });
    const seen: string[] = [];
    const error = await (async () => {
      for await (const item of stream) {
        seen.push(item);
        controller.abort(new Error("caller stop"));
      }
    })().catch((e: unknown) => e);
    expect(seen).toEqual(["first"]);
    expect(error).toMatchObject({ message: "caller stop" });
    const aborted = probe.events(SPEC, (e) => e.data, { signal: AbortSignal.abort("early") });
    await expect(collect(aborted)).rejects.toBe("early");
  });
});
