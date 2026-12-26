/**
 * Runtime seams used by the client for waiting between retries, drawing jitter, and minting idempotency keys. Not
 * re-exported from the package entry point: tests pass `InternalClientOptions` to the client constructor to make
 * backoff and keys deterministic.
 */
import type { ClientOptions } from "./client.js";

export const RUNTIME: unique symbol = Symbol("callmodal.runtime");

export interface Runtime {
  sleep: (ms: number) => Promise<void>;
  random: () => number;
  /** Source of auto-generated `Idempotency-Key` values (Web Crypto `randomUUID`, Node ≥ 20 and browsers). */
  randomUUID: () => string;
}

export interface InternalClientOptions extends ClientOptions {
  [RUNTIME]?: Partial<Runtime>;
}

export const defaultRuntime: Runtime = {
  sleep: (ms) =>
    new Promise((resolve) => {
      setTimeout(resolve, ms);
    }),
  random: Math.random,
  randomUUID: () => globalThis.crypto.randomUUID(),
};

export function resolveRuntime(options: ClientOptions): Runtime {
  const overrides = (options as InternalClientOptions)[RUNTIME];
  return { ...defaultRuntime, ...overrides };
}
