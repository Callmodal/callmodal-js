import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { pathOf } from "../src/resources/base.js";
import { CallList, CallModalError } from "../src/index.js";
import { BASE_URL, server, sseResponse, testClient } from "./helpers.js";

function call(id: string): { call_id: string } {
  return { call_id: id };
}

const PAGES: Record<string, { calls: { call_id: string }[]; next_cursor: string | null }> = {
  "": { calls: [call("c1"), call("c2")], next_cursor: "k2" },
  k2: { calls: [call("c3")], next_cursor: "k3" },
  k3: { calls: [call("c4")], next_cursor: "" },
};

function legacyPages(pages = PAGES): URLSearchParams[] {
  const seen: URLSearchParams[] = [];
  server.use(
    http.get(`${BASE_URL}/v1/calls`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      seen.push(params);
      const page = pages[params.get("cursor") ?? ""];
      return HttpResponse.json({ ...page, total_count: 4 });
    }),
  );
  return seen;
}

async function ids(list: CallList): Promise<string[]> {
  const found: string[] = [];
  for await (const item of list) {
    found.push(item.call_id);
  }
  return found;
}

describe("calls.list", () => {
  it("walks 3 legacy pages, re-sending the filters with each cursor", async () => {
    const seen = legacyPages();
    const { client } = testClient();
    const list = client.calls.list({ limit: 2, status: "completed" });
    expect(list).toBeInstanceOf(CallList);
    expect(list.params).toEqual({ limit: 2, status: "completed" });
    expect(await ids(list)).toEqual(["c1", "c2", "c3", "c4"]);
    expect(seen.map((p) => p.get("cursor"))).toEqual([null, "k2", "k3"]);
    expect(seen.every((p) => p.get("limit") === "2" && p.get("status") === "completed")).toBe(true);
  });

  it("awaits to the first page with total_count, fetched once and shared with iteration", async () => {
    const seen = legacyPages();
    const { client } = testClient();
    const list = client.calls.list();
    const first = await list;
    expect(first.total_count).toBe(4);
    expect(first.calls.map((c) => c.call_id)).toEqual(["c1", "c2"]);
    const pages: number[] = [];
    for await (const page of list.iterPages()) {
      pages.push(page.calls.length);
    }
    expect(pages).toEqual([2, 1, 1]);
    expect(seen).toHaveLength(3);
  });

  it("stops on a page without calls even when it carries a cursor", async () => {
    const seen = legacyPages({
      "": { calls: [call("c1")], next_cursor: "k2" },
      k2: { calls: [], next_cursor: "k3" },
    });
    const { client } = testClient();
    expect(await ids(client.calls.list())).toEqual(["c1"]);
    expect(seen).toHaveLength(2);
  });

  it("stops on a null cursor and propagates errors through await", async () => {
    legacyPages({ "": { calls: [call("c1")], next_cursor: null } });
    const { client } = testClient();
    expect(await ids(client.calls.list())).toEqual(["c1"]);
    server.use(
      http.get(`${BASE_URL}/v1/calls`, () =>
        HttpResponse.json({ status: "error", message: "bad" }, { status: 400 }),
      ),
    );
    await expect(client.calls.list().then((page) => page.calls)).rejects.toMatchObject({
      status: 400,
    });
  });
});

describe("calls.send", () => {
  it("sends encrypted_key as a header and an auto Idempotency-Key", async () => {
    const headers: Headers[] = [];
    server.use(
      http.post(`${BASE_URL}/v1/calls`, ({ request }) => {
        headers.push(request.headers);
        return HttpResponse.json({ status: "success", call_id: "c1" });
      }),
    );
    const { client } = testClient();
    const sent = await client.calls.send(
      { phone_number: "+15550100", task: "Say hi" },
      { encryptedKey: "ek_live_1", timeout: 5_000 },
    );
    expect(sent).toMatchObject({ call_id: "c1" });
    await client.calls.send({ phone_number: "+15550100" }, { idempotencyKey: "fixed" });
    expect(headers[0]?.get("encrypted_key")).toBe("ek_live_1");
    expect(headers[0]?.get("Idempotency-Key")).toBe("00000000-0000-4000-8000-000000000001");
    expect(headers[1]?.get("encrypted_key")).toBeNull();
    expect(headers[1]?.get("Idempotency-Key")).toBe("fixed");
  });
});

describe("calls text answers", () => {
  it("returns the JSON transcript by default and text formats as strings", async () => {
    const seen: { format: string | null; accept: string | null }[] = [];
    server.use(
      http.get(`${BASE_URL}/v1/calls/c1/transcript`, ({ request }) => {
        const format = new URL(request.url).searchParams.get("format");
        seen.push({ format, accept: request.headers.get("Accept") });
        return format === "json"
          ? HttpResponse.json({ call_id: "c1", transcripts: [] })
          : HttpResponse.text("1\n00:00:00,420 --> 00:00:02,180\nassistant: Hi.\n");
      }),
    );
    const { client } = testClient();
    expect(await client.calls.transcript("c1")).toEqual({ call_id: "c1", transcripts: [] });
    expect(await client.calls.transcript("c1", { format: "json" })).toMatchObject({
      call_id: "c1",
    });
    const srt = await client.calls.transcript("c1", { format: "srt" });
    expect(srt).toContain("00:00:00,420 --> 00:00:02,180");
    expect(seen).toEqual([
      { format: "json", accept: "application/json" },
      { format: "json", accept: "application/json" },
      { format: "srt", accept: "text/plain" },
    ]);
  });

  it("returns the CSV export as text", async () => {
    server.use(
      http.get(`${BASE_URL}/v1/calls/export`, () =>
        HttpResponse.text("call_id,status\nc1,completed\n", {
          headers: { "Content-Type": "text/csv" },
        }),
      ),
    );
    const { client } = testClient();
    expect(await client.calls.export()).toBe("call_id,status\nc1,completed\n");
  });
});

describe("calls.events", () => {
  it("yields each payload with its event name as type, reconnecting after a drop", async () => {
    const lastIds: (string | null)[] = [];
    server.use(
      http.get(`${BASE_URL}/v1/calls/c1/events/stream`, ({ request }) => {
        lastIds.push(request.headers.get("Last-Event-ID"));
        return lastIds.length === 1
          ? sseResponse([], true)
          : sseResponse([
              'id: 1\nevent: call.started\ndata: {"call_id":"c1","seq":1}\n\n',
              'id: 2\nevent: call.ended\ndata: "not an object"\n\n',
            ]);
      }),
    );
    const { client, sleeps } = testClient();
    const stream = client.calls.events("c1");
    const events: unknown[] = [];
    for await (const event of stream) {
      events.push(event);
    }
    expect(events).toEqual([
      { call_id: "c1", seq: 1, type: "call.started" },
      { type: "call.ended" },
    ]);
    expect(lastIds).toEqual([null, null]);
    expect(sleeps).toHaveLength(1);
    expect(stream.lastEventId).toBe("2");
  });

  it("starts from a given event id", async () => {
    const lastIds: (string | null)[] = [];
    server.use(
      http.get(`${BASE_URL}/v1/calls/c1/events/stream`, ({ request }) => {
        lastIds.push(request.headers.get("Last-Event-ID"));
        return sseResponse([]);
      }),
    );
    const { client } = testClient();
    for await (const event of client.calls.events("c1", { lastEventId: "41" })) {
      expect(event).toBeUndefined();
    }
    expect(lastIds).toEqual(["41"]);
  });
});

describe("pathOf", () => {
  it("fills segments in order, percent-encoded, and rejects a wrong count", () => {
    expect(pathOf("/v1/a/{x}/b/{y}", "a b", 3)).toBe("/v1/a/a%20b/b/3");
    expect(() => pathOf("/v1/a/{x}/b/{y}", "only")).toThrow(CallModalError);
    expect(() => pathOf("/v1/a/{x}", "one", "two")).toThrow(/Too many path parameters/);
  });
});
