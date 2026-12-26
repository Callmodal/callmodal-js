import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { BASE_URL, server, testClient } from "./helpers.js";

describe("numbers", () => {
  it.each([
    ["purchase", "/numbers/purchase"],
    ["purchaseV1", "/v1/numbers/purchase"],
  ] as const)("%s sends encrypted_key only when given", async (method, path) => {
    const keys: (string | null)[] = [];
    server.use(
      http.post(`${BASE_URL}${path}`, ({ request }) => {
        keys.push(request.headers.get("encrypted_key"));
        return HttpResponse.json({ status: "pending", order_id: "o1" }, { status: 202 });
      }),
    );
    const { client } = testClient();
    const body = { phone_number: "+14155550100" } as never;
    const result = await client.numbers[method](body, { encryptedKey: "ek_live_1" });
    await client.numbers[method](body);
    expect(result).toEqual({ status: "pending", order_id: "o1" });
    expect(keys).toEqual(["ek_live_1", null]);
  });

  it("iterates every pool across pages", async () => {
    const cursors: (string | null)[] = [];
    server.use(
      http.get(`${BASE_URL}/v1/number_pools`, ({ request }) => {
        const cursor = new URL(request.url).searchParams.get("cursor");
        cursors.push(cursor);
        const last = cursor === "c2";
        return HttpResponse.json({
          data: [{ id: last ? "pl2" : "pl1" }],
          pagination: { has_more: !last, next_cursor: last ? null : "c2" },
          errors: null,
        });
      }),
    );
    const { client } = testClient();
    const ids: string[] = [];
    for await (const pool of client.numbers.pools.list({ limit: 1 })) {
      ids.push(pool.id);
    }
    expect(ids).toEqual(["pl1", "pl2"]);
    expect(cursors).toEqual([null, "c2"]);
  });

  it("percent-encodes E.164 numbers in paths", async () => {
    const paths: string[] = [];
    server.use(
      http.get(`${BASE_URL}/v1/inbound/*`, ({ request }) => {
        paths.push(new URL(request.url).pathname);
        return HttpResponse.json({ phone_number: "+14155550100" });
      }),
    );
    const { client } = testClient();
    await client.numbers.inbound.get("+14155550100");
    await client.numbers.inbound.smsGet("+14155550100");
    expect(paths).toEqual(["/v1/inbound/%2B14155550100", "/v1/inbound/%2B14155550100/sms"]);
  });
});
