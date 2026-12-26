/**
 * The HTTP transport behind every resource (specs/26 §3, §2.2): authentication headers, per-attempt timeouts, the
 * shared retry policy, the auto `Idempotency-Key` for POSTs, caller cancellation, and reading each response kind.
 */
import { APIConnectionError, APITimeoutError, CallModalError, makeAPIError } from "../errors.js";
import type { Runtime } from "../internal.js";
import { VERSION } from "../version.js";
import {
  encodeQuery,
  type RequestOptions,
  type RequestSpec,
  type ResponseKind,
} from "./request.js";

export const CLIENT_HEADER = "X-CM-Client";

const BACKOFF_BASE_MS = 500;
const BACKOFF_CAP_MS = 8_000;
const MAX_RETRY_AFTER_MS = 60_000;
const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([408, 429, 500, 502, 503, 504]);
const IDEMPOTENCY_IN_PROGRESS = "IDEMPOTENCY_IN_PROGRESS";
const ACCEPT_HEADERS: Readonly<Record<ResponseKind, string>> = {
  json: "application/json",
  text: "text/plain",
  binary: "*/*",
  stream: "text/event-stream",
  redirect: "application/json",
};

/** Full-jitter exponential backoff: a uniform draw in `[0, min(cap, base * 2^attempt))`. */
export function backoffDelay(attempt: number, random: () => number): number {
  return Math.min(BACKOFF_CAP_MS, BACKOFF_BASE_MS * 2 ** attempt) * random();
}

/** `Retry-After` as milliseconds (delta-seconds or HTTP date), or `null` when absent, invalid, or too long. */
export function parseRetryAfter(value: string | null, now: number): number | null {
  if (value === null || value.trim() === "") {
    return null;
  }
  const seconds = Number(value);
  const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(value) - now;
  if (!Number.isFinite(ms) || ms < 0 || ms > MAX_RETRY_AFTER_MS) {
    return null;
  }
  return ms;
}

/** A body as JSON when it parses, else the raw text; an empty body is `null`. */
export async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text === "") {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function isRetryableStatus(status: number, body: unknown): boolean {
  if (RETRYABLE_STATUSES.has(status)) {
    return true;
  }
  return status === 409 && makeAPIError(status, body, null).code === IDEMPOTENCY_IN_PROGRESS;
}

function isRedirect(response: Response): boolean {
  return response.type === "opaqueredirect" || (response.status >= 300 && response.status < 400);
}

type Attempt =
  | { kind: "ok"; value: unknown }
  | { kind: "retry"; error: Error; retryAfterMs: number | null }
  | { kind: "fail"; error: unknown };

export interface TransportConfig {
  baseURL: string;
  timeout: number;
  maxRetries: number;
  apiKey: string | undefined;
  orgId: string | undefined;
  fetch: typeof fetch;
  defaultHeaders: Record<string, string>;
  runtime: Runtime;
}

/** Links a per-attempt controller to the caller's signal and the timeout. */
class AttemptSignal {
  readonly controller = new AbortController();
  timedOut = false;
  readonly #timer: ReturnType<typeof setTimeout>;
  readonly #caller: AbortSignal | undefined;
  readonly #onCallerAbort = (): void => {
    this.controller.abort(this.#caller?.reason);
  };

  constructor(timeout: number, caller: AbortSignal | undefined) {
    this.#caller = caller;
    caller?.addEventListener("abort", this.#onCallerAbort, { once: true });
    this.#timer = setTimeout(() => {
      this.timedOut = true;
      this.controller.abort();
    }, timeout);
  }

  /** Stop the timeout; with `detach`, also stop following the caller's signal. */
  settle(detach: boolean): void {
    clearTimeout(this.#timer);
    if (detach) {
      this.#caller?.removeEventListener("abort", this.#onCallerAbort);
    }
  }
}

export class Transport {
  readonly config: TransportConfig;

  constructor(config: TransportConfig) {
    this.config = config;
  }

  get runtime(): Runtime {
    return this.config.runtime;
  }

  /** Send `spec`, retrying retryable failures, and read the answer as `spec.accept` says (default `json`). */
  async request(spec: RequestSpec, options: RequestOptions = {}): Promise<unknown> {
    const headers = this.#headers(spec, options);
    for (let attempt = 0; ; attempt += 1) {
      options.signal?.throwIfAborted();
      const outcome = await this.#attempt(spec, options, headers);
      if (outcome.kind === "ok") {
        return outcome.value;
      }
      if (outcome.kind === "fail") {
        throw outcome.error;
      }
      if (attempt >= this.config.maxRetries) {
        throw outcome.error;
      }
      await this.runtime.sleep(outcome.retryAfterMs ?? backoffDelay(attempt, this.runtime.random));
    }
  }

  /** Open a server-sent event stream: the 2xx `Response` with its body unread (retries apply until then). */
  async stream(spec: RequestSpec, options: RequestOptions = {}): Promise<Response> {
    return (await this.request({ ...spec, accept: "stream" }, options)) as Response;
  }

  #headers(spec: RequestSpec, options: RequestOptions): Headers {
    const { apiKey, orgId, defaultHeaders, runtime } = this.config;
    const headers = new Headers({ Accept: ACCEPT_HEADERS[spec.accept ?? "json"] });
    headers.set(CLIENT_HEADER, `callmodal-typescript/${VERSION}`);
    if (apiKey !== undefined) {
      headers.set("Authorization", `Bearer ${apiKey}`);
    }
    if (orgId !== undefined) {
      headers.set("X-CM-Org-Id", orgId);
    }
    for (const [name, value] of Object.entries(defaultHeaders)) {
      headers.set(name, value);
    }
    if (spec.json !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    const idempotencyKey =
      options.idempotencyKey ?? (spec.method === "POST" ? runtime.randomUUID() : undefined);
    if (idempotencyKey !== undefined) {
      headers.set("Idempotency-Key", idempotencyKey);
    }
    for (const [name, value] of Object.entries({ ...spec.headers, ...options.headers })) {
      headers.set(name, value);
    }
    return headers;
  }

  #body(spec: RequestSpec): BodyInit | undefined {
    if (spec.form !== undefined) {
      return spec.form;
    }
    return spec.json === undefined ? undefined : JSON.stringify(spec.json);
  }

  async #attempt(spec: RequestSpec, options: RequestOptions, headers: Headers): Promise<Attempt> {
    const timeout = options.timeout ?? this.config.timeout;
    const signal = new AttemptSignal(timeout, options.signal);
    let keepOpen = false;
    try {
      const body = this.#body(spec);
      const response = await this.config.fetch(
        `${this.config.baseURL}${spec.path}${encodeQuery(spec.query)}`,
        {
          method: spec.method,
          headers,
          signal: signal.controller.signal,
          ...(body === undefined ? {} : { body }),
          ...(spec.accept === "redirect" ? { redirect: "manual" as const } : {}),
        },
      );
      const outcome = await this.#classify(spec.accept ?? "json", response);
      keepOpen = outcome.kind === "ok" && spec.accept === "stream";
      return outcome;
    } catch (error) {
      return this.#thrown(error, options.signal, signal.timedOut, timeout);
    } finally {
      signal.settle(!keepOpen);
    }
  }

  async #classify(accept: ResponseKind, response: Response): Promise<Attempt> {
    if (accept === "redirect" && isRedirect(response)) {
      return { kind: "ok", value: this.#location(response) };
    }
    if (!response.ok) {
      const body = await readBody(response);
      const error = makeAPIError(response.status, body, response.headers.get("X-Request-Id"));
      if (!isRetryableStatus(response.status, body)) {
        return { kind: "fail", error };
      }
      const retryAfterMs = parseRetryAfter(response.headers.get("Retry-After"), Date.now());
      return { kind: "retry", error, retryAfterMs };
    }
    return { kind: "ok", value: await this.#read(accept, response) };
  }

  async #read(accept: ResponseKind, response: Response): Promise<unknown> {
    switch (accept) {
      case "stream":
        return response;
      case "text":
        return response.text();
      case "binary":
        return response.arrayBuffer();
      case "redirect":
        throw new CallModalError(
          `Expected a redirect with a Location header, got HTTP ${response.status}`,
        );
      case "json":
        return readBody(response);
    }
  }

  #location(response: Response): string {
    const location = response.headers.get("Location");
    if (location === null || location === "") {
      const detail =
        response.type === "opaqueredirect"
          ? "the runtime hides redirects from manual fetches (opaqueredirect)"
          : `HTTP ${response.status} has no Location header`;
      throw new CallModalError(`Expected a redirect with a Location header: ${detail}`);
    }
    return location;
  }

  #thrown(
    error: unknown,
    caller: AbortSignal | undefined,
    timedOut: boolean,
    timeout: number,
  ): Attempt {
    if (caller?.aborted === true) {
      return { kind: "fail", error: caller.reason };
    }
    if (error instanceof CallModalError) {
      return { kind: "fail", error };
    }
    const wrapped = timedOut
      ? new APITimeoutError(`Request timed out after ${timeout} ms`, { cause: error })
      : new APIConnectionError("Connection error", { cause: error });
    return { kind: "retry", error: wrapped, retryAfterMs: null };
  }
}
