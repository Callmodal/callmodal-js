/**
 * Base of every resource namespace (`client.calls`, `client.pathways.versions`, ...): the transport plus the result
 * shapes resources return — a single (envelope-unwrapped) body, a cursor-paginated list, and an SSE stream — and
 * one-line verb helpers (`httpGet`, `httpPost`, ...) for the common JSON requests.
 */
import { CallModalError } from "../errors.js";
import { PagePromise, type PageQuery } from "../core/pagination.js";
import {
  unwrapEnvelope,
  type HttpMethod,
  type QueryValue,
  type RequestOptions,
  type RequestSpec,
} from "../core/request.js";
import { EventStream, type ServerSentEvent } from "../core/streaming.js";
import type { Transport } from "../core/transport.js";

/** Options of the requests that may pick the org's BYO Telnyx account (calls, number purchases). */
export interface EncryptedKeyOptions extends RequestOptions {
  /** Selects the org's BYO Telnyx account (header `encrypted_key`, specs/05 §2). */
  encryptedKey?: string | undefined;
}

export interface StreamOptions extends Omit<RequestOptions, "idempotencyKey"> {
  /** Resume after this event id (sent as `Last-Event-ID` on the first connection). */
  lastEventId?: string;
}

const PATH_PARAM = /\{[^}]+\}/g;

/** `template` with its `{name}` segments replaced, in order, by the percent-encoded `values`. */
export function pathOf(template: string, ...values: readonly (string | number)[]): string {
  let index = 0;
  const path = template.replace(PATH_PARAM, (segment) => {
    const value = values[index];
    index += 1;
    if (value === undefined) {
      throw new CallModalError(`Missing path parameter ${segment} for ${template}`);
    }
    return encodeURIComponent(String(value));
  });
  if (index !== values.length) {
    throw new CallModalError(`Too many path parameters for ${template}`);
  }
  return path;
}

/** The request parts the verb helpers add to a method and path; `undefined` parts are left out. */
interface SpecParts {
  query?: object | undefined;
  json?: unknown;
}

function buildSpec(method: HttpMethod, path: string, parts: SpecParts): RequestSpec {
  const spec: RequestSpec = { method, path };
  if (parts.query !== undefined) {
    spec.query = parts.query as Record<string, QueryValue>;
  }
  if (parts.json !== undefined) {
    spec.json = parts.json;
  }
  return spec;
}

export abstract class APIResource {
  protected readonly transport: Transport;

  constructor(transport: Transport) {
    this.transport = transport;
  }

  /**
   * Send `spec` and return its result: a JSON body is unwrapped from its envelope (`data`), text, binary and redirect
   * answers come back as `string`, `ArrayBuffer`, and the `Location` URL.
   */
  protected async call<T>(spec: RequestSpec, options?: RequestOptions): Promise<T> {
    const body = await this.transport.request(spec, options);
    return (spec.accept ?? "json") === "json" ? (unwrapEnvelope(body) as T) : (body as T);
  }

  /** `GET path?query`: the unwrapped JSON body. */
  protected httpGet<T>(path: string, query?: object, options?: RequestOptions): Promise<T> {
    return this.call<T>(buildSpec("GET", path, { query }), options);
  }

  /** `DELETE path?query`: the unwrapped JSON body. */
  protected httpDelete<T>(path: string, query?: object, options?: RequestOptions): Promise<T> {
    return this.call<T>(buildSpec("DELETE", path, { query }), options);
  }

  /** `POST path` with a JSON body (none when `json` is `undefined`). */
  protected httpPost<T>(path: string, json?: unknown, options?: RequestOptions): Promise<T> {
    return this.call<T>(buildSpec("POST", path, { json }), options);
  }

  /** `PATCH path` with a JSON body. */
  protected httpPatch<T>(path: string, json: unknown, options?: RequestOptions): Promise<T> {
    return this.call<T>(buildSpec("PATCH", path, { json }), options);
  }

  /** `PUT path` with a JSON body. */
  protected httpPut<T>(path: string, json: unknown, options?: RequestOptions): Promise<T> {
    return this.call<T>(buildSpec("PUT", path, { json }), options);
  }

  /** `POST path` with a JSON body and the `encrypted_key` header when `options.encryptedKey` is given. */
  protected httpPostWithKey<T>(
    path: string,
    json: unknown,
    options: EncryptedKeyOptions = {},
  ): Promise<T> {
    const { encryptedKey, ...requestOptions } = options;
    const spec = buildSpec("POST", path, { json });
    if (encryptedKey !== undefined) {
      spec.headers = { encrypted_key: encryptedKey };
    }
    return this.call<T>(spec, requestOptions);
  }

  /** `POST path` with a JSON body, read as raw bytes (audio answers). */
  protected httpPostBinary(
    path: string,
    json: unknown,
    options?: RequestOptions,
  ): Promise<ArrayBuffer> {
    return this.call<ArrayBuffer>(
      { ...buildSpec("POST", path, { json }), accept: "binary" },
      options,
    );
  }

  /** `POST path` with a multipart body. */
  protected httpForm<T>(path: string, form: FormData, options?: RequestOptions): Promise<T> {
    return this.call<T>({ method: "POST", path, form }, options);
  }

  /** A cursor-paginated envelope list at `GET path?query`. */
  protected httpPage<T>(path: string, query?: object, options?: RequestOptions): PagePromise<T> {
    return this.page<T>(buildSpec("GET", path, { query }), options);
  }

  /** A cursor-paginated list: `await` for the first page, `for await` for every item. */
  protected page<T>(spec: RequestSpec, options?: RequestOptions): PagePromise<T> {
    const fetchPage = (query: PageQuery): Promise<unknown> =>
      this.transport.request({ ...spec, query }, options);
    return new PagePromise<T>(fetchPage, spec.query ?? {});
  }

  /** A resumable server-sent event stream whose events `map` turns into results. */
  protected stream<T>(
    spec: RequestSpec,
    map: (event: ServerSentEvent) => T,
    options: StreamOptions = {},
  ): EventStream<T> {
    const { lastEventId, signal: callerSignal, ...requestOptions } = options;
    return new EventStream<T>(
      (headers, signal) =>
        this.transport.stream(
          { ...spec, headers: { ...spec.headers, ...headers } },
          { ...requestOptions, signal },
        ),
      map,
      {
        maxRetries: this.transport.config.maxRetries,
        runtime: this.transport.runtime,
        lastEventId: lastEventId ?? null,
        signal: callerSignal,
      },
    );
  }
}
