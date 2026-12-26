// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CallModalError, WebhookVerificationError, webhooks } from "../src/index.js";

interface Vector {
  name: string;
  secrets: string[];
  timestamp: number;
  body: string;
  x_cm_signature: string;
  x_webhook_signature: string;
}

const VECTORS = (
  JSON.parse(
    readFileSync(
      new URL("../../../openapi/fixtures/webhook_signature_vectors.json", import.meta.url),
      "utf8",
    ),
  ) as { vectors: Vector[] }
).vectors;

function findVector(name: string): Vector {
  const found = VECTORS.find((v) => v.name === name);
  if (found === undefined) {
    throw new Error(`missing vector ${name}`);
  }
  return found;
}

const SINGLE = findVector("single_secret");
const at = (timestamp: number) => ({ now: () => timestamp });

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => null,
    (error: unknown) => error,
  );
}

describe("shared signature vectors", () => {
  it.each(VECTORS.flatMap((v) => v.secrets.map((secret) => [v.name, secret, v] as const)))(
    "%s verifies X-CM-Signature with %s",
    async (_name, secret, vector) => {
      const body = await webhooks.verify(
        vector.body,
        { "X-CM-Signature": vector.x_cm_signature },
        secret,
        at(vector.timestamp),
      );
      expect(body).toEqual(JSON.parse(vector.body));
    },
  );

  it.each(VECTORS.map((v) => [v.name, v] as const))(
    "%s verifies the compat X-Webhook-Signature with the current secret",
    async (_name, vector) => {
      const headers = new Headers({ "X-Webhook-Signature": vector.x_webhook_signature });
      await expect(
        webhooks.verify(encode(vector.body), headers, vector.secrets[0] ?? ""),
      ).resolves.toEqual(JSON.parse(vector.body));
    },
  );
});

function encode(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

describe("verify rejections", () => {
  const signed = { "x-cm-signature": SINGLE.x_cm_signature };

  it.each([
    ["a tampered body", '{"a":2}', signed, SINGLE.timestamp, /No webhook signature matches/],
    ["an expired timestamp", SINGLE.body, signed, SINGLE.timestamp + 301, /outside the tolerance/],
    ["a future timestamp", SINGLE.body, signed, SINGLE.timestamp - 301, /outside the tolerance/],
    ["a header without v1", SINGLE.body, { "X-CM-Signature": "t=1700000000" }, 0, /Malformed/],
    ["a non-integer t", SINGLE.body, { "X-CM-Signature": "t=soon,v1=ab" }, 0, /Malformed/],
    ["a header without t", SINGLE.body, { "X-CM-Signature": "v1=ab,junk" }, 0, /Malformed/],
    [
      "missing headers",
      SINGLE.body,
      { "Content-Type": "application/json" },
      0,
      /Missing X-CM-Signature/,
    ],
    [
      "a wrong compat signature",
      SINGLE.body,
      { "X-Webhook-Signature": "00" },
      0,
      /No webhook signature matches/,
    ],
  ])("rejects %s", async (_label, body, headers, now, message) => {
    const error = await rejection(webhooks.verify(body, headers, "whsec_test", at(now)));
    expect(error).toBeInstanceOf(WebhookVerificationError);
    expect(error).toBeInstanceOf(CallModalError);
    expect(String(error)).toMatch(message);
  });

  it("honours a custom tolerance and the default clock", async () => {
    await expect(
      webhooks.verify(SINGLE.body, signed, "whsec_test", {
        now: () => SINGLE.timestamp + 600,
        toleranceSeconds: 600,
      }),
    ).resolves.toEqual({ a: 1 });
    await expect(webhooks.verify(SINGLE.body, signed, "whsec_test")).rejects.toThrow(
      /outside the tolerance/,
    );
  });

  it("rejects bodies that are not JSON objects even when correctly signed", async () => {
    for (const [body, message] of [
      ["not json", /not valid JSON/],
      ["[1,2]", /not a JSON object/],
    ] as const) {
      const signature = await compatSignature("whsec_test", body);
      const error = await rejection(
        webhooks.verify(body, { "X-Webhook-Signature": signature }, "whsec_test"),
      );
      expect(error).toBeInstanceOf(WebhookVerificationError);
      expect(String(error)).toMatch(message);
    }
  });

  it("compares signatures in constant time over equal lengths only", () => {
    expect(webhooks.timingSafeEqual("abc", "abc")).toBe(true);
    expect(webhooks.timingSafeEqual("abc", "abd")).toBe(false);
    expect(webhooks.timingSafeEqual("abc", "abcd")).toBe(false);
  });
});

async function compatSignature(secret: string, body: string): Promise<string> {
  const { createHmac } = await import("node:crypto");
  return createHmac("sha256", secret).update(body).digest("hex");
}

describe("constructEvent", () => {
  it.each([
    [{ id: "e1", type: "call.completed", data: {}, created_at: "t" }, "envelope"],
    [{ batch_id: "b1", phase: "completed" }, "batch_status"],
    [{ category: "call", seq: 3, call_id: "c1" }, "live"],
    [{ call_id: "c1", status: "completed" }, "call"],
  ] as const)("tags %j as %s", async (payload, kind) => {
    const body = JSON.stringify(payload);
    const event = await webhooks.constructEvent(
      body,
      { "X-Webhook-Signature": await compatSignature("whsec_test", body) },
      "whsec_test",
    );
    expect(event.kind).toBe(kind);
    expect(event.event).toEqual(payload);
  });

  it("verifies the call_object vector into a Call Object", async () => {
    const callObject = findVector("call_object");
    const event = await webhooks.constructEvent(
      callObject.body,
      { "X-CM-Signature": callObject.x_cm_signature },
      "whsec_test",
      at(callObject.timestamp),
    );
    expect(event).toMatchObject({ kind: "call", event: { status: "completed" } });
    if (event.kind === "call") {
      expect(event.event.call_id).toBe("0193c5d2-7a41-7c3e-9b1f-2d8e4a6c0f13");
    }
  });
});
