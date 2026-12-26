/**
 * Request descriptions shared by the transport and the resource classes (specs/26 §3, §2.2): query
 * and body encoding, and the envelope unwrap of specs/31 §1.
 */

export type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

/**
 * How a 2xx answer is read: `json` parses the body (an empty body is `null`), `text` returns it as a string, `binary`
 * as an `ArrayBuffer`, `stream` hands back the open `Response` (server-sent events), and `redirect` returns the
 * `Location` of a 3xx answer without following it.
 */
export type ResponseKind = "json" | "text" | "binary" | "stream" | "redirect";

export type QueryValue = string | number | boolean | Date | null | undefined | object;

export interface RequestSpec {
  method: HttpMethod;
  /** Path relative to the base URL, already templated (resources use `pathOf`, which percent-encodes ids). */
  path: string;
  query?: Record<string, QueryValue>;
  /** JSON body; `null` fields are sent as `null` (they clear a field), `undefined` fields are dropped. */
  json?: unknown;
  /** Multipart body; `fetch` sets the `Content-Type` boundary. */
  form?: FormData;
  headers?: Record<string, string>;
  accept?: ResponseKind;
}

export interface RequestOptions {
  /** Per-attempt timeout in milliseconds; overrides the client's. */
  timeout?: number;
  /** Aborting it rejects with the signal's reason; an aborted request is never retried. */
  signal?: AbortSignal;
  /** Sent as `Idempotency-Key` on any method; POSTs get a generated key when omitted. */
  idempotencyKey?: string;
  /** Headers for this request only; they override the client's. */
  headers?: Record<string, string>;
}

const ENVELOPE_KEYS: ReadonlySet<string> = new Set([
  "data",
  "errors",
  "pagination",
  "meta",
  "request_id",
]);

function queryString(value: Exclude<QueryValue, null | undefined>): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === "object") {
    return JSON.stringify(value);
  }
  return String(value);
}

/**
 * The query string (with a leading `?`, or empty): `null`/`undefined` values are dropped, arrays repeat the key, dates
 * are ISO 8601, other objects are JSON.
 */
export function encodeQuery(query: Readonly<Record<string, QueryValue>> | undefined): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    const values: readonly QueryValue[] = Array.isArray(value) ? value : [value];
    for (const item of values) {
      if (item !== null && item !== undefined) {
        params.append(key, queryString(item));
      }
    }
  }
  const encoded = params.toString();
  return encoded === "" ? "" : `?${encoded}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** `body.data` of an envelope response (specs/31 §1); any other body unchanged. */
export function unwrapEnvelope(body: unknown): unknown {
  if (isRecord(body) && "data" in body && Object.keys(body).every((k) => ENVELOPE_KEYS.has(k))) {
    return body.data;
  }
  return body;
}
