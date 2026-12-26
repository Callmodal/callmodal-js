import { describe, expectTypeOf, it } from "vitest";
import type { CallList } from "../src/index.js";
import {
  CallModalClient,
  type AgentView,
  type CallLiveEvent,
  type CallObject,
  type EventStream,
  type JsonBody,
  type JsonResult,
  type ContactView,
  type MemoryView,
  type PersonaView,
  type TranscriptResponse,
  type ClientOptions,
  type CursorPage,
  type HealthStatus,
  type PagePromise,
  type RequestOptions,
} from "../src/index.js";
import type {
  ApiKeyCreated,
  ApiKeyView,
  AuditLogView,
  BalanceView,
  CheckoutView,
  CitationSchemaView,
  DispositionView,
  DncEntryView,
  ErasureStarted,
  EvalRunsStarted,
  EvalRunView,
  EvalSetupDetail,
  EvalSetupView,
  InvitationView,
  InvoiceView,
  LedgerEntryView,
  MemberView,
  MeView,
  OrgEvent,
  OrgSecretView,
  OrgSettings,
  OrgView,
  PageItem,
  PlanView,
  SubscriptionView,
  WebhookDeliveryView,
  WebhookEndpointView,
  WebhookEventType,
} from "../src/index.js";
import type { components } from "../src/schema.js";
import type * as webhooks from "../src/webhooks.js";

describe("public types", () => {
  it("types health.get() from the OpenAPI schema", () => {
    const client = new CallModalClient({ apiKey: "k" });
    expectTypeOf(client.health.get()).resolves.toEqualTypeOf<HealthStatus>();
    expectTypeOf<HealthStatus>().toEqualTypeOf<{ status: "ok" }>();
    expectTypeOf<Parameters<typeof client.health.get>[0]>().toEqualTypeOf<
      RequestOptions | undefined
    >();
  });

  it("accepts the documented options only", () => {
    expectTypeOf<ClientOptions>().toHaveProperty("orgId");
    // `process.env.X` is `string | undefined`; it must be accepted under `exactOptionalPropertyTypes`
    expectTypeOf<{ apiKey: string | undefined }>().toExtend<ClientOptions>();
    // @ts-expect-error unknown options are rejected
    new CallModalClient({ apiKey: "k", region: "eu" });
  });

  it("makes a page promise awaitable and async-iterable", () => {
    expectTypeOf<PagePromise<number>>().toExtend<PromiseLike<CursorPage<number>>>();
    expectTypeOf<PagePromise<number>>().toExtend<AsyncIterable<number>>();
    expectTypeOf<CursorPage<number>>().toExtend<AsyncIterable<number>>();
  });

  it("narrows constructEvent results by kind", () => {
    type Event = Awaited<ReturnType<typeof webhooks.constructEvent>>;
    expectTypeOf<Extract<Event, { kind: "call" }>["event"]>().toHaveProperty("call_id");
    expectTypeOf<Extract<Event, { kind: "batch_status" }>["event"]>().toHaveProperty("batch_id");
  });

  it("types resource results from the OpenAPI operations, unwrapping envelopes", () => {
    const client = new CallModalClient({ apiKey: "k" });
    expectTypeOf(client.calls.get("c1")).resolves.toEqualTypeOf<CallObject>();
    expectTypeOf(client.agents.get("a1")).resolves.toEqualTypeOf<AgentView>();
    expectTypeOf<JsonResult<"agents_get">>().toEqualTypeOf<AgentView>();
    expectTypeOf<JsonResult<"tools_get">>().toHaveProperty("tool");
    expectTypeOf(client.personas.list()).toEqualTypeOf<PagePromise<PersonaView>>();
    expectTypeOf(client.calls.list()).toEqualTypeOf<CallList>();
    expectTypeOf(client.calls.events("c1")).toEqualTypeOf<EventStream<CallLiveEvent>>();
    expectTypeOf<CallLiveEvent>().toHaveProperty("type").toEqualTypeOf<string>();
  });

  it("picks the transcript result by format", () => {
    const client = new CallModalClient({ apiKey: "k" });
    expectTypeOf(client.calls.transcript("c1")).resolves.toEqualTypeOf<TranscriptResponse>();
    expectTypeOf(
      client.calls.transcript("c1", { format: "json" }),
    ).resolves.toEqualTypeOf<TranscriptResponse>();
    expectTypeOf(client.calls.transcript("c1", { format: "vtt" })).resolves.toEqualTypeOf<string>();
    expectTypeOf(client.calls.export()).resolves.toEqualTypeOf<string>();
  });

  it("types request bodies and query parameters", () => {
    const client = new CallModalClient({ apiKey: "k" });
    expectTypeOf<JsonBody<"agents_create">>().not.toBeNever();
    expectTypeOf<JsonBody<"calls_stop">>().toBeNever();
    void client.calls.send({ phone_number: "+15550100" });
    // @ts-expect-error unknown body keys are rejected
    void client.calls.send({ phone_number: "+15550100", phone: "x" });
    // @ts-expect-error phone_number is required
    void client.calls.send({ task: "hi" });
    // @ts-expect-error unknown query parameters are rejected
    void client.agents.list({ order: "asc" });
  });

  it("types the content resources: audio bytes, memory pages, uploads, legacy lists", () => {
    const client = new CallModalClient({ apiKey: "k" });
    expectTypeOf(
      client.voices.speak({ text: "hi" } as never),
    ).resolves.toEqualTypeOf<ArrayBuffer>();
    expectTypeOf(client.memory.list()).toEqualTypeOf<PagePromise<MemoryView>>();
    expectTypeOf(client.contacts.list()).toEqualTypeOf<PagePromise<ContactView>>();
    expectTypeOf(client.numbers.inbound.list()).resolves.toEqualTypeOf<
      components["schemas"]["InboundListResponse"]
    >();
    expectTypeOf(client.numbers.purchaseV1({ area_code: "628" })).resolves.toEqualTypeOf<
      | components["schemas"]["NumberPurchasedResponse"]
      | components["schemas"]["NumberOrderPendingResponse"]
    >();
    expectTypeOf(client.knowledge.search("KB-1", {} as never)).resolves.toBeArray();
    void client.knowledge.upload([new File(["a"], "a.txt"), new File(["b"], "b.txt")]);
    void client.voices.clone(new Uint8Array([1]), { name: "Me", language_codes: ["en"] });
    // @ts-expect-error a clone needs a name
    void client.voices.clone(new Uint8Array([1]), {});
    // @ts-expect-error messagesList needs the visitor session token
    void client.widgets.messagesList({ after: "m1" });
  });

  it("types the admin resources from the OpenAPI schema", () => {
    const client = new CallModalClient({ apiKey: "k" });
    expectTypeOf(
      client.billing.subscriptionGet(),
    ).resolves.toEqualTypeOf<SubscriptionView | null>();
    expectTypeOf<JsonResult<"billing_subscription_get">>().toEqualTypeOf<SubscriptionView | null>();
    expectTypeOf<JsonResult<"billing_subscription_create">>().toEqualTypeOf<
      CheckoutView | SubscriptionView
    >();
    expectTypeOf(client.billing.invoicePdf("in1")).resolves.toEqualTypeOf<string>();
    expectTypeOf(client.compliance.dnc.export()).resolves.toEqualTypeOf<string>();
    expectTypeOf(client.webhooks.events()).toEqualTypeOf<EventStream<OrgEvent>>();
    expectTypeOf(client.auditLogs.list()).toEqualTypeOf<PagePromise<AuditLogView>>();
    // @ts-expect-error analytics reports need a from/to window
    void client.analytics.overview({});
  });

  it("matches every hand-named admin result type to the generated one", () => {
    expectTypeOf<JsonResult<"api_keys_list">>().toEqualTypeOf<ApiKeyView[]>();
    expectTypeOf<JsonResult<"api_keys_create">>().toEqualTypeOf<ApiKeyCreated>();
    expectTypeOf<JsonResult<"api_keys_revoke">>().toEqualTypeOf<ApiKeyView>();
    expectTypeOf<JsonResult<"billing_balance_get">>().toEqualTypeOf<BalanceView>();
    expectTypeOf<JsonResult<"billing_plans_list">>().toEqualTypeOf<PlanView[]>();
    expectTypeOf<JsonResult<"billing_topup_create">>().toEqualTypeOf<CheckoutView>();
    expectTypeOf<JsonResult<"billing_subscription_cancel">>().toEqualTypeOf<SubscriptionView>();
    expectTypeOf<PageItem<"billing_invoices_list">>().toEqualTypeOf<InvoiceView>();
    expectTypeOf<PageItem<"billing_ledger_list">>().toEqualTypeOf<LedgerEntryView>();
    expectTypeOf<PageItem<"audit_logs_list">>().toEqualTypeOf<AuditLogView>();
    expectTypeOf<JsonResult<"dispositions_list">>().toEqualTypeOf<DispositionView[]>();
    expectTypeOf<JsonResult<"dispositions_update">>().toEqualTypeOf<DispositionView>();
    expectTypeOf<PageItem<"citation_schemas_list">>().toEqualTypeOf<CitationSchemaView>();
    expectTypeOf<JsonResult<"citation_schemas_get">>().toEqualTypeOf<CitationSchemaView>();
    expectTypeOf<PageItem<"evals_runs_list">>().toEqualTypeOf<EvalRunView>();
    expectTypeOf<JsonResult<"evals_runs_get">>().toEqualTypeOf<EvalRunView>();
    expectTypeOf<JsonResult<"evals_run">>().toEqualTypeOf<EvalRunsStarted>();
    expectTypeOf<JsonResult<"contacts_erase">>().toEqualTypeOf<ErasureStarted>();
    expectTypeOf<JsonResult<"dnc_import">>().toEqualTypeOf<
      components["schemas"]["DncImportStarted"]
    >();
    expectTypeOf<PageItem<"evals_setups_list">>().toEqualTypeOf<EvalSetupView>();
    expectTypeOf<JsonResult<"evals_setups_get">>().toEqualTypeOf<EvalSetupDetail>();
    expectTypeOf<PageItem<"dnc_list">>().toEqualTypeOf<DncEntryView>();
    expectTypeOf<JsonResult<"dnc_create">>().toEqualTypeOf<DncEntryView>();
    expectTypeOf<JsonResult<"me_get">>().toEqualTypeOf<MeView>();
    expectTypeOf<JsonResult<"org_update">>().toEqualTypeOf<OrgView>();
    expectTypeOf<JsonResult<"org_members_list">>().toEqualTypeOf<MemberView[]>();
    expectTypeOf<JsonResult<"org_members_update">>().toEqualTypeOf<MemberView>();
    expectTypeOf<JsonResult<"org_invitations_list">>().toEqualTypeOf<InvitationView[]>();
    expectTypeOf<JsonResult<"org_secrets_list">>().toEqualTypeOf<OrgSecretView[]>();
    expectTypeOf<JsonResult<"org_secrets_put">>().toEqualTypeOf<OrgSecretView>();
    expectTypeOf<JsonResult<"org_settings_update">>().toEqualTypeOf<OrgSettings>();
    expectTypeOf<JsonResult<"webhooks_endpoints_list">>().toEqualTypeOf<WebhookEndpointView[]>();
    expectTypeOf<JsonResult<"webhooks_endpoints_update">>().toEqualTypeOf<WebhookEndpointView>();
    expectTypeOf<PageItem<"webhooks_deliveries_list">>().toEqualTypeOf<WebhookDeliveryView>();
    expectTypeOf<JsonResult<"webhooks_deliveries_replay">>().toEqualTypeOf<WebhookDeliveryView>();
    expectTypeOf<JsonResult<"webhooks_event_types_list">>().toEqualTypeOf<WebhookEventType[]>();
  });
});
