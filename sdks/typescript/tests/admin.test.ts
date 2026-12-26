// @vitest-environment node
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { CallModalError } from "../src/index.js";
import { BASE_URL, server, sseResponse, testClient } from "./helpers.js";

interface Upload {
  filename: string;
  type: string;
  text: string;
}

async function uploaded(request: Request): Promise<Upload> {
  const form = await request.formData();
  const file = form.get("file") as File;
  return { filename: file.name, type: file.type, text: await file.text() };
}

describe("billing", () => {
  it("returns the invoice PDF Location without following the redirect", async () => {
    const followed: string[] = [];
    let redirectMode: RequestRedirect | undefined;
    server.use(
      http.get(`${BASE_URL}/v1/billing/invoices/in1/pdf`, () =>
        HttpResponse.text("", { status: 302, headers: { Location: `${BASE_URL}/files/in1.pdf` } }),
      ),
      http.get(`${BASE_URL}/files/in1.pdf`, ({ request }) => {
        followed.push(request.url);
        return HttpResponse.text("pdf");
      }),
    );
    const fetchSpy: typeof fetch = (input, init) => {
      redirectMode = init?.redirect;
      return fetch(input, init);
    };
    const { client } = testClient({ fetch: fetchSpy });
    await expect(client.billing.invoicePdf("in1")).resolves.toBe(`${BASE_URL}/files/in1.pdf`);
    expect(redirectMode).toBe("manual");
    expect(followed).toEqual([]);
  });

  it("rejects a 302 without Location", async () => {
    server.use(
      http.get(
        `${BASE_URL}/v1/billing/invoices/in1/pdf`,
        () => new HttpResponse(null, { status: 302 }),
      ),
    );
    const { client } = testClient();
    await expect(client.billing.invoicePdf("in1")).rejects.toBeInstanceOf(CallModalError);
  });

  it("resolves subscriptionGet to null when the org has no subscription", async () => {
    server.use(
      http.get(`${BASE_URL}/v1/billing/subscription`, () =>
        HttpResponse.json({ data: null, errors: null }),
      ),
    );
    const { client } = testClient();
    await expect(client.billing.subscriptionGet()).resolves.toBeNull();
  });

  it("sends the subscriptionCancel body on DELETE when given", async () => {
    const bodies: string[] = [];
    server.use(
      http.delete(`${BASE_URL}/v1/billing/subscription`, async ({ request }) => {
        bodies.push(await request.text());
        return HttpResponse.json({ data: { status: "canceled" }, errors: null });
      }),
    );
    const { client } = testClient();
    await client.billing.subscriptionCancel({ at_period_end: false });
    await client.billing.subscriptionCancel();
    expect(bodies).toEqual(['{"at_period_end":false}', ""]);
  });
});

describe("compliance.dnc", () => {
  function recordImports(): Upload[] {
    const uploads: Upload[] = [];
    server.use(
      http.post(`${BASE_URL}/v1/dnc/import`, async ({ request }) => {
        uploads.push(await uploaded(request));
        return HttpResponse.json(
          { data: { import_id: "im1", status: "pending" }, errors: null },
          { status: 202 },
        );
      }),
    );
    return uploads;
  }

  it("uploads raw CSV text as dnc.csv (text/csv)", async () => {
    const uploads = recordImports();
    const { client } = testClient();
    const result = await client.compliance.dnc.import("phone_number\n+15550100\n");
    expect(result).toEqual({ import_id: "im1", status: "pending" });
    expect(uploads).toEqual([
      { filename: "dnc.csv", type: "text/csv", text: "phone_number\n+15550100\n" },
    ]);
  });

  it("keeps an explicit file name and content type", async () => {
    const uploads = recordImports();
    const { client } = testClient();
    await client.compliance.dnc.import({
      filename: "blocked.txt",
      content: new TextEncoder().encode("phone_number\n"),
      contentType: "text/plain",
    });
    expect(uploads).toEqual([
      { filename: "blocked.txt", type: "text/plain", text: "phone_number\n" },
    ]);
  });

  it("exports the list as CSV text", async () => {
    server.use(
      http.get(`${BASE_URL}/v1/dnc/export`, () =>
        HttpResponse.text("phone_number\n+15550100\n", { headers: { "Content-Type": "text/csv" } }),
      ),
    );
    const { client } = testClient();
    await expect(client.compliance.dnc.export()).resolves.toBe("phone_number\n+15550100\n");
  });
});

describe("webhooks.events", () => {
  it("joins types, parses envelopes, and reconnects after a drop", async () => {
    const seen: { types: string | null; lastId: string | null }[] = [];
    server.use(
      http.get(`${BASE_URL}/v1/events/stream`, ({ request }) => {
        seen.push({
          types: new URL(request.url).searchParams.get("types"),
          lastId: request.headers.get("Last-Event-ID"),
        });
        return seen.length === 1
          ? sseResponse([], true)
          : sseResponse([
              'id: e1\nevent: call.started\ndata: {"id":"e1","type":"call.started"}\n\n',
              'id: e2\nevent: sms.received\ndata: {"id":"e2","type":"sms.received"}\n\n',
            ]);
      }),
    );
    const { client, sleeps } = testClient();
    const stream = client.webhooks.events({ types: ["call.*", "sms.received"] });
    const events: unknown[] = [];
    for await (const event of stream) {
      events.push(event);
    }
    expect(events).toEqual([
      { id: "e1", type: "call.started" },
      { id: "e2", type: "sms.received" },
    ]);
    expect(seen).toEqual([
      { types: "call.*,sms.received", lastId: null },
      { types: "call.*,sms.received", lastId: null },
    ]);
    expect(sleeps).toHaveLength(1);
    expect(stream.lastEventId).toBe("e2");
  });

  it("sends a string filter as is, no filter when omitted, and the starting Last-Event-ID", async () => {
    const seen: { search: string; lastId: string | null }[] = [];
    server.use(
      http.get(`${BASE_URL}/v1/events/stream`, ({ request }) => {
        seen.push({
          search: new URL(request.url).search,
          lastId: request.headers.get("Last-Event-ID"),
        });
        return sseResponse([]);
      }),
    );
    const { client } = testClient();
    for await (const event of client.webhooks.events({ types: "call.ended" })) {
      expect(event).toBeUndefined();
    }
    for await (const event of client.webhooks.events({ lastEventId: "e9" })) {
      expect(event).toBeUndefined();
    }
    expect(seen).toEqual([
      { search: "?types=call.ended", lastId: null },
      { search: "", lastId: "e9" },
    ]);
  });
});

describe("cursor lists", () => {
  it("iterates every audit log entry across pages", async () => {
    const cursors: (string | null)[] = [];
    server.use(
      http.get(`${BASE_URL}/v1/audit_logs`, ({ request }) => {
        const cursor = new URL(request.url).searchParams.get("cursor");
        cursors.push(cursor);
        return HttpResponse.json(
          cursor === null
            ? { data: [{ id: "a1" }], pagination: { next_cursor: "c2", has_more: true } }
            : { data: [{ id: "a2" }], pagination: { next_cursor: null, has_more: false } },
        );
      }),
    );
    const { client } = testClient();
    const ids: string[] = [];
    for await (const entry of client.auditLogs.list({ limit: 1 })) {
      ids.push(entry.id);
    }
    expect(ids).toEqual(["a1", "a2"]);
    expect(cursors).toEqual([null, "c2"]);
  });
});

describe("agent onboarding", () => {
  it("polls with the secret in X-Poll-Secret, never in the URL", async () => {
    const seen: { url: string; secret: string | null }[] = [];
    server.use(
      http.get(`${BASE_URL}/v1/agent-onboarding/keys/r1`, ({ request }) => {
        seen.push({ url: request.url, secret: request.headers.get("X-Poll-Secret") });
        return HttpResponse.json({ data: { request_id: "r1", status: "denied" }, errors: null });
      }),
    );
    const { client } = testClient();
    await expect(
      client.apiKeys.agentOnboarding.get("r1", { pollSecret: "ps_agent" }),
    ).resolves.toMatchObject({ status: "denied" });
    await client.apiKeys.agentOnboarding.get("r1", { headers: { "X-Poll-Secret": "ps_header" } });
    await client.apiKeys.agentOnboarding.get("r1");
    expect(seen).toEqual([
      { url: `${BASE_URL}/v1/agent-onboarding/keys/r1`, secret: "ps_agent" },
      { url: `${BASE_URL}/v1/agent-onboarding/keys/r1`, secret: "ps_header" },
      { url: `${BASE_URL}/v1/agent-onboarding/keys/r1`, secret: null },
    ]);
  });
});
