/**
 * `CallModalClient` (specs/26 §3): option resolution and the resource namespaces. Requests go through the shared
 * `Transport` (authentication headers, timeouts, retries, idempotency keys); resource classes mirror the Python SDK
 * tree in camelCase.
 */
import { Transport } from "./core/transport.js";
import { resolveRuntime } from "./internal.js";
import { AnalysisResource } from "./resources/analysis.js";
import { AnalyticsResource } from "./resources/analytics.js";
import { ApiKeysResource } from "./resources/api-keys.js";
import { AuditLogsResource } from "./resources/audit-logs.js";
import { BillingResource } from "./resources/billing.js";
import { ComplianceResource } from "./resources/compliance.js";
import { OrgResource } from "./resources/org.js";
import { UsageResource } from "./resources/usage.js";
import { WebhooksResource } from "./resources/webhooks.js";
import { AccountsResource } from "./resources/accounts.js";
import { AgentsResource } from "./resources/agents.js";
import { BatchesResource } from "./resources/batches.js";
import { CallsResource } from "./resources/calls.js";
import { HealthResource } from "./resources/health.js";
import { KnowledgeResource } from "./resources/knowledge.js";
import { ContactsResource, MemoryResource } from "./resources/memory.js";
import { NumbersResource } from "./resources/numbers.js";
import { PathwaysResource } from "./resources/pathways.js";
import { PersonasResource } from "./resources/personas.js";
import { SmsResource } from "./resources/sms.js";
import { ToolsResource } from "./resources/tools.js";
import { VoicesResource } from "./resources/voices.js";
import { WidgetsResource } from "./resources/widgets.js";

export { backoffDelay, CLIENT_HEADER, parseRetryAfter } from "./core/transport.js";
export type { HealthStatus } from "./resources/health.js";

export interface ClientOptions {
  /** API key; defaults to `process.env.CALLMODAL_API_KEY` where `process` exists. */
  apiKey?: string | undefined;
  /** API origin; defaults to `process.env.CALLMODAL_BASE_URL`, then `DEFAULT_BASE_URL`. */
  baseURL?: string | undefined;
  /** Per-attempt timeout in milliseconds. */
  timeout?: number | undefined;
  /** Retries after the first attempt for retryable failures. */
  maxRetries?: number | undefined;
  /** Acts on behalf of a sub-account (`X-CM-Org-Id`). */
  orgId?: string | undefined;
  /** Custom `fetch` implementation (defaults to the global one). */
  fetch?: typeof fetch | undefined;
  /** Extra headers sent with every request; they override the SDK defaults. */
  defaultHeaders?: Record<string, string> | undefined;
}

export const DEFAULT_BASE_URL = "https://api.callmodal.com";
export const DEFAULT_TIMEOUT_MS = 30_000;
export const DEFAULT_MAX_RETRIES = 2;

interface ProcessLike {
  process?: { env?: Record<string, string | undefined> };
}

function readEnv(name: string): string | undefined {
  const value = (globalThis as ProcessLike).process?.env?.[name];
  return value === "" ? undefined : value;
}

function stripTrailingSlashes(url: string): string {
  return url.replace(/\/+$/, "");
}

export class CallModalClient {
  readonly baseURL: string;
  readonly timeout: number;
  readonly maxRetries: number;
  readonly health: HealthResource;
  readonly calls: CallsResource;
  readonly batches: BatchesResource;
  readonly pathways: PathwaysResource;
  readonly personas: PersonasResource;
  readonly agents: AgentsResource;
  readonly tools: ToolsResource;
  readonly knowledge: KnowledgeResource;
  readonly voices: VoicesResource;
  readonly numbers: NumbersResource;
  readonly accounts: AccountsResource;
  readonly sms: SmsResource;
  readonly widgets: WidgetsResource;
  readonly memory: MemoryResource;
  readonly contacts: ContactsResource;
  readonly analytics: AnalyticsResource;
  readonly apiKeys: ApiKeysResource;
  readonly auditLogs: AuditLogsResource;
  readonly billing: BillingResource;
  readonly analysis: AnalysisResource;
  readonly compliance: ComplianceResource;
  readonly org: OrgResource;
  readonly usage: UsageResource;
  readonly webhooks: WebhooksResource;

  constructor(options: ClientOptions = {}) {
    this.baseURL = stripTrailingSlashes(
      options.baseURL ?? readEnv("CALLMODAL_BASE_URL") ?? DEFAULT_BASE_URL,
    );
    this.timeout = options.timeout ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    const transport = new Transport({
      baseURL: this.baseURL,
      timeout: this.timeout,
      maxRetries: this.maxRetries,
      apiKey: options.apiKey ?? readEnv("CALLMODAL_API_KEY"),
      orgId: options.orgId,
      fetch: options.fetch ?? globalThis.fetch.bind(globalThis),
      defaultHeaders: options.defaultHeaders ?? {},
      runtime: resolveRuntime(options),
    });
    this.health = new HealthResource(transport);
    this.calls = new CallsResource(transport);
    this.batches = new BatchesResource(transport);
    this.pathways = new PathwaysResource(transport);
    this.personas = new PersonasResource(transport);
    this.agents = new AgentsResource(transport);
    this.tools = new ToolsResource(transport);
    this.knowledge = new KnowledgeResource(transport);
    this.voices = new VoicesResource(transport);
    this.numbers = new NumbersResource(transport);
    this.accounts = new AccountsResource(transport);
    this.sms = new SmsResource(transport);
    this.widgets = new WidgetsResource(transport);
    this.memory = new MemoryResource(transport);
    this.contacts = new ContactsResource(transport);
    this.analytics = new AnalyticsResource(transport);
    this.apiKeys = new ApiKeysResource(transport);
    this.auditLogs = new AuditLogsResource(transport);
    this.billing = new BillingResource(transport);
    this.analysis = new AnalysisResource(transport);
    this.compliance = new ComplianceResource(transport);
    this.org = new OrgResource(transport);
    this.usage = new UsageResource(transport);
    this.webhooks = new WebhooksResource(transport);
  }
}
