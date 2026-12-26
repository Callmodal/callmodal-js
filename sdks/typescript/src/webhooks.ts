/**
 * Webhook signature verification (specs/19 §8, specs/26 §3) with Web Crypto HMAC-SHA256, so it runs in Node ≥ 20,
 * browsers, Deno, Bun, and edge runtimes. Web Crypto is asynchronous, so both helpers return promises.
 *
 * `X-CM-Signature: t=<unix>,v1=<hex HMAC-SHA256(secret, "<t>." + raw body)>[,v1=...]` carries one `v1` per active
 * secret during a rotation; any match is accepted when `t` is within `toleranceSeconds` of now. Without it, the compat
 * `X-Webhook-Signature` (hex HMAC-SHA256 of the raw body, no timestamp) is checked. Always verify the raw bytes
 * before parsing them.
 */
import { WebhookVerificationError } from "./errors.js";
import type { components } from "./schema.js";

export { WebhookVerificationError };

export const SIGNATURE_HEADER = "X-CM-Signature";
export const COMPAT_SIGNATURE_HEADER = "X-Webhook-Signature";
export const DEFAULT_TOLERANCE_SECONDS = 300;

type Schemas = components["schemas"];

/** A verified webhook body, tagged by the shape its keys identify. */
export type WebhookEvent =
  | { kind: "envelope"; event: Schemas["EnvelopeEventWebhook"] }
  | { kind: "batch_status"; event: Schemas["BatchStatusWebhook"] }
  | { kind: "live"; event: Schemas["LiveEventWebhook"] }
  | { kind: "call"; event: Schemas["CallObject"] };

export interface VerifyOptions {
  /** Accepted clock skew between the signature timestamp and now, in seconds (default 300). */
  toleranceSeconds?: number;
  /** Current Unix time in seconds (default `Date.now() / 1000`). */
  now?: () => number;
}

export type WebhookHeaders = Headers | Readonly<Record<string, string | undefined>>;

const encoder = new TextEncoder();
const MALFORMED = `Malformed ${SIGNATURE_HEADER} header.`;
const NO_MATCH = "No webhook signature matches the payload.";
const INTEGER = /^-?\d+$/;

function header(headers: WebhookHeaders, name: string): string | null {
  if (headers instanceof Headers) {
    return headers.get(name);
  }
  const wanted = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === wanted && value !== undefined) {
      return value;
    }
  }
  return null;
}

function toBytes(payload: string | Uint8Array): Uint8Array {
  return typeof payload === "string" ? encoder.encode(payload) : payload;
}

async function hexHmac(secret: string, message: Uint8Array): Promise<string> {
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await globalThis.crypto.subtle.sign("HMAC", key, message as BufferSource);
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

/** Compare two strings in time independent of where they differ (lengths are not secret). */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) {
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return diff === 0;
}

function parseSignature(value: string): { timestamp: number; signatures: string[] } {
  let timestamp: number | null = null;
  const signatures: string[] = [];
  for (const part of value.split(",")) {
    const separator = part.indexOf("=");
    if (separator === -1) {
      continue;
    }
    const key = part.slice(0, separator).trim();
    const item = part.slice(separator + 1).trim();
    if (key === "t") {
      if (!INTEGER.test(item)) {
        throw new WebhookVerificationError(MALFORMED);
      }
      timestamp = Number(item);
    } else if (key === "v1" && item !== "") {
      signatures.push(item);
    }
  }
  if (timestamp === null || signatures.length === 0) {
    throw new WebhookVerificationError(MALFORMED);
  }
  return { timestamp, signatures };
}

async function verifySigned(
  payload: Uint8Array,
  value: string,
  secret: string,
  toleranceSeconds: number,
  now: number,
): Promise<void> {
  const { timestamp, signatures } = parseSignature(value);
  if (Math.abs(now - timestamp) > toleranceSeconds) {
    throw new WebhookVerificationError("Webhook timestamp is outside the tolerance window.");
  }
  const prefix = encoder.encode(`${timestamp}.`);
  const message = new Uint8Array(prefix.length + payload.length);
  message.set(prefix);
  message.set(payload, prefix.length);
  const expected = await hexHmac(secret, message);
  if (!signatures.some((candidate) => timingSafeEqual(expected, candidate))) {
    throw new WebhookVerificationError(NO_MATCH);
  }
}

async function verifyCompat(payload: Uint8Array, value: string, secret: string): Promise<void> {
  if (!timingSafeEqual(await hexHmac(secret, payload), value.trim())) {
    throw new WebhookVerificationError(NO_MATCH);
  }
}

function parseObject(payload: Uint8Array): Record<string, unknown> {
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(payload));
  } catch (error) {
    throw new WebhookVerificationError("Webhook payload is not valid JSON.", { cause: error });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new WebhookVerificationError("Webhook payload is not a JSON object.");
  }
  return body as Record<string, unknown>;
}

/**
 * The parsed JSON body once its signature checks out; rejects with `WebhookVerificationError` otherwise. Pass the raw
 * request body exactly as received.
 */
export async function verify(
  rawBody: string | Uint8Array,
  headers: WebhookHeaders,
  secret: string,
  options: VerifyOptions = {},
): Promise<Record<string, unknown>> {
  const payload = toBytes(rawBody);
  const signed = header(headers, SIGNATURE_HEADER);
  if (signed !== null) {
    const now = options.now?.() ?? Date.now() / 1000;
    const tolerance = options.toleranceSeconds ?? DEFAULT_TOLERANCE_SECONDS;
    await verifySigned(payload, signed, secret, tolerance, now);
  } else {
    const compat = header(headers, COMPAT_SIGNATURE_HEADER);
    if (compat === null) {
      throw new WebhookVerificationError(
        `Missing ${SIGNATURE_HEADER} and ${COMPAT_SIGNATURE_HEADER} headers.`,
      );
    }
    await verifyCompat(payload, compat, secret);
  }
  return parseObject(payload);
}

function hasKeys(body: Record<string, unknown>, keys: readonly string[]): boolean {
  return keys.every((key) => key in body);
}

/** Tag a verified body: envelope events (`id`, `type`, `data`), batch phases, compat live events, else a Call Object. */
export function classifyEvent(body: Record<string, unknown>): WebhookEvent {
  if (hasKeys(body, ["id", "type", "data"])) {
    return { kind: "envelope", event: body as Schemas["EnvelopeEventWebhook"] };
  }
  if (hasKeys(body, ["batch_id", "phase"])) {
    return { kind: "batch_status", event: body as Schemas["BatchStatusWebhook"] };
  }
  if (hasKeys(body, ["category", "seq"])) {
    return { kind: "live", event: body as Schemas["LiveEventWebhook"] };
  }
  return { kind: "call", event: body as Schemas["CallObject"] };
}

/** `verify`, then tag the body with the webhook shape its keys identify (`classifyEvent`). */
export async function constructEvent(
  rawBody: string | Uint8Array,
  headers: WebhookHeaders,
  secret: string,
  options: VerifyOptions = {},
): Promise<WebhookEvent> {
  return classifyEvent(await verify(rawBody, headers, secret, options));
}
