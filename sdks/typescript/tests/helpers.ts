import { HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { CallModalClient, type ClientOptions } from "../src/client.js";
import type { PagePromise } from "../src/core/pagination.js";
import type { RequestOptions, RequestSpec } from "../src/core/request.js";
import type { EventStream, ServerSentEvent } from "../src/core/streaming.js";
import { Transport } from "../src/core/transport.js";
import { RUNTIME, type InternalClientOptions, type Runtime } from "../src/internal.js";
import { APIResource, type StreamOptions } from "../src/resources/base.js";

export const BASE_URL = "http://api.test";

export const server = setupServer();

export interface TestClient {
  client: CallModalClient;
  sleeps: number[];
}

function recordingRuntime(sleeps: number[], random: number): Runtime {
  let keys = 0;
  return {
    sleep: (ms: number) => {
      sleeps.push(ms);
      return Promise.resolve();
    },
    random: () => random,
    randomUUID: () => {
      keys += 1;
      return `00000000-0000-4000-8000-${String(keys).padStart(12, "0")}`;
    },
  };
}

/** A client whose retry waits are recorded instead of slept and whose jitter draw is fixed. */
export function testClient(options: ClientOptions = {}, random = 0.5): TestClient {
  const sleeps: number[] = [];
  const internal: InternalClientOptions = {
    baseURL: BASE_URL,
    apiKey: "cm_test_key",
    ...options,
    [RUNTIME]: recordingRuntime(sleeps, random),
  };
  return { client: new CallModalClient(internal), sleeps };
}

/** A resource exposing the protected helpers so the core can be tested without a real resource family. */
export class ProbeResource extends APIResource {
  send<T>(spec: RequestSpec, options?: RequestOptions): Promise<T> {
    return this.call<T>(spec, options);
  }

  list<T>(spec: RequestSpec, options?: RequestOptions): PagePromise<T> {
    return this.page<T>(spec, options);
  }

  events<T>(
    spec: RequestSpec,
    map: (event: ServerSentEvent) => T,
    options?: StreamOptions,
  ): EventStream<T> {
    return this.stream(spec, map, options);
  }
}

export interface TestProbe {
  probe: ProbeResource;
  sleeps: number[];
}

/** A `ProbeResource` over a transport with the same recording runtime as `testClient`. */
export function testProbe(
  overrides: Partial<{ timeout: number; maxRetries: number; fetch: typeof fetch }> = {},
  random = 0.5,
): TestProbe {
  const sleeps: number[] = [];
  const runtime = recordingRuntime(sleeps, random);
  const transport = new Transport({
    baseURL: BASE_URL,
    timeout: overrides.timeout ?? 30_000,
    maxRetries: overrides.maxRetries ?? 2,
    apiKey: "cm_test_key",
    orgId: undefined,
    fetch: overrides.fetch ?? globalThis.fetch.bind(globalThis),
    defaultHeaders: {},
    runtime,
  });
  return { probe: new ProbeResource(transport), sleeps };
}

const encoder = new TextEncoder();

/** A body that sends `chunks`, then either closes or errors (a dropped connection). */
export function sseBody(chunks: string[], drop: boolean): ReadableStream<Uint8Array> {
  const pending = [...chunks];
  return new ReadableStream({
    pull(controller) {
      const chunk = pending.shift();
      if (chunk !== undefined) {
        controller.enqueue(encoder.encode(chunk));
      } else if (drop) {
        controller.error(new TypeError("connection reset"));
      } else {
        controller.close();
      }
    },
  });
}

export function sseResponse(chunks: string[], drop = false): Response {
  return new HttpResponse(sseBody(chunks, drop), {
    headers: { "Content-Type": "text/event-stream" },
  });
}
