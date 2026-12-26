/**
 * The SDK against a running stack (specs/26 §8, Decision P18-T03d): one benign call per resource family on a fresh
 * org on plan `scale` (citations need it), create→delete where a call creates something, and the typed error of a missing resource. Driven by
 * `tests_e2e/test_sdk_typescript.py`, which seeds the org and passes its URL and key in the environment.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { CallModalClient, NotFoundError } from "../../src/index.js";

function required(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === "") {
    throw new Error(`${name} is not set: run this suite through tests_e2e/test_sdk_typescript.py`);
  }
  return value;
}

const RUN = Date.now().toString(36);
const DAY_MS = 86_400_000;
/** The last 30 days (report windows are at most 92 days). */
const WINDOW = {
  from: new Date(Date.now() - 30 * DAY_MS).toISOString(),
  to: new Date().toISOString(),
};
/** A NANP number the seeded org does not use (555-01xx is reserved for fiction). */
const DNC_NUMBER = `+1415555${String(100 + (Date.now() % 100)).padStart(4, "0")}`;

let client: CallModalClient;

beforeAll(() => {
  client = new CallModalClient({
    baseURL: required("CALLMODAL_IT_BASE_URL"),
    apiKey: required("CALLMODAL_IT_API_KEY"),
    maxRetries: 1,
  });
});

describe("core and conversation resources", () => {
  it("reads health, calls, batches, personas, agents, tools", async () => {
    await expect(client.health.get()).resolves.toEqual({ status: "ok" });
    const calls = await client.calls.list({ limit: 5 });
    expect(calls.calls).toBeInstanceOf(Array);
    await expect(client.batches.list()).resolves.toBeDefined();
    expect((await client.personas.list()).data).toBeInstanceOf(Array);
    expect((await client.agents.list()).data).toBeInstanceOf(Array);
    await expect(client.tools.list()).resolves.toBeDefined();
  });

  it("creates, reads and deletes a pathway; a missing one is a NotFoundError", async () => {
    const created = await client.pathways.create({ name: `SDK IT ${RUN}` });
    const pathwayId = created.pathway_id;
    expect(pathwayId).toBeTypeOf("string");
    const pathway = await client.pathways.get(pathwayId);
    expect(pathway).toMatchObject({ name: `SDK IT ${RUN}` });
    await client.pathways.delete(pathwayId);
    await expect(client.pathways.get(pathwayId)).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      client.pathways.get("00000000-0000-7000-8000-000000000000"),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("content resources", () => {
  it("lists knowledge, voices, numbers, accounts, SMS, widgets, memory, contacts", async () => {
    await expect(client.knowledge.list()).resolves.toBeDefined();
    await expect(client.voices.list()).resolves.toBeDefined();
    await expect(client.numbers.inbound.list()).resolves.toBeDefined();
    await expect(client.accounts.list()).resolves.toBeDefined();
    expect((await client.sms.conversations.list()).data).toBeInstanceOf(Array);
    await expect(client.widgets.list()).resolves.toBeDefined();
    expect((await client.memory.list()).data).toBeInstanceOf(Array);
    expect((await client.contacts.list()).data).toBeInstanceOf(Array);
  });
});

describe("admin resources", () => {
  it("reads analytics, usage, keys, the audit log, and billing", async () => {
    await expect(client.analytics.overview(WINDOW)).resolves.toBeDefined();
    await expect(client.usage.get(WINDOW)).resolves.toBeDefined();
    const keys = await client.apiKeys.list();
    expect(keys.length).toBeGreaterThan(0);
    let entries = 0;
    for await (const entry of client.auditLogs.list({ limit: 2 })) {
      expect(entry.id).toBeTypeOf("string");
      entries += 1;
      if (entries === 4) {
        break;
      }
    }
    const balance = await client.billing.balanceGet();
    expect(balance).toBeTypeOf("object");
  });

  it("reads the org, its settings, and the caller", async () => {
    const me = await client.org.me();
    const org = await client.org.get();
    expect(me).toBeTypeOf("object");
    expect(org.id).toBeTypeOf("string");
    await expect(client.org.settings.get()).resolves.toBeTypeOf("object");
  });

  it("manages analysis configuration", async () => {
    expect(await client.analysis.dispositions.list()).toBeInstanceOf(Array);
    const schema = await client.analysis.citationSchemas.create({
      name: `SDK IT ${RUN}`,
      variables: [{ name: "budget", type: "number", description: "Monthly budget." }],
    } as never);
    await client.analysis.citationSchemas.delete(schema.citation_schema_id);
    expect((await client.analysis.evals.setupsList()).data).toBeInstanceOf(Array);
  });

  it("adds, checks, exports and removes a do-not-call entry", async () => {
    await client.compliance.dnc.create({ phone_number: DNC_NUMBER });
    const check = await client.compliance.dnc.check({ phone_numbers: [DNC_NUMBER] });
    expect(JSON.stringify(check)).toContain(DNC_NUMBER);
    await expect(client.compliance.dnc.export()).resolves.toContain(DNC_NUMBER);
    await client.compliance.dnc.delete(DNC_NUMBER);
    await expect(client.compliance.dnc.export()).resolves.not.toContain(DNC_NUMBER);
  });

  it("reads webhook event types and the signing secret", async () => {
    expect((await client.webhooks.eventTypesList()).length).toBeGreaterThan(0);
    await expect(client.webhooks.signingSecretGet()).resolves.toBeTypeOf("object");
    expect(await client.webhooks.endpoints.list()).toBeInstanceOf(Array);
  });
});
