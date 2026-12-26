// @vitest-environment node
import { B, MULTIPART, routeSuite, type Row } from "./routes.js";

const P = "%2B15550100";
const W = { from: "2026-01-01", to: "2026-01-31" } as const;
const WQ = "from=2026-01-01&to=2026-01-31";
const A = "/v1/analytics";

const ANALYTICS: Row[] = [
  ["analytics_answered_by", (c) => c.analytics.answeredBy(W), `${A}/answered_by?${WQ}`],
  [
    "analytics_cost",
    (c) => c.analytics.cost({ ...W, interval: "day" }),
    `${A}/cost?${WQ}&interval=day`,
  ],
  ["analytics_dispositions", (c) => c.analytics.dispositions(W), `${A}/dispositions?${WQ}`],
  ["analytics_end_reasons", (c) => c.analytics.endReasons(W), `${A}/end_reasons?${WQ}`],
  ["analytics_evals", (c) => c.analytics.evals(W), `${A}/evals?${WQ}`],
  ["analytics_interruptions", (c) => c.analytics.interruptions(W), `${A}/interruptions?${WQ}`],
  ["analytics_latency", (c) => c.analytics.latency(W), `${A}/latency?${WQ}`],
  [
    "analytics_overview",
    (c) => c.analytics.overview({ ...W, direction: "inbound" }),
    `${A}/overview?${WQ}&direction=inbound`,
  ],
  [
    "analytics_pathway_funnel",
    (c) => c.analytics.pathwayFunnel({ ...W, pathway_id: "pw 1" }),
    `${A}/pathway_funnel?${WQ}&pathway_id=pw+1`,
  ],
  [
    "analytics_usage",
    (c) => c.analytics.usage({ ...W, include_sub_accounts: true }),
    `${A}/usage?${WQ}&include_sub_accounts=true`,
  ],
  ["analytics_volume", (c) => c.analytics.volume(W), `${A}/volume?${WQ}`],
];

const KEYS_AND_AUDIT: Row[] = [
  ["api_keys_list", (c) => c.apiKeys.list(), "/v1/api_keys"],
  ["api_keys_create", (c) => c.apiKeys.create(B), "/v1/api_keys", B],
  ["api_keys_update", (c) => c.apiKeys.update("k1", B), "/v1/api_keys/k1", B],
  ["api_keys_revoke", (c) => c.apiKeys.revoke("k1"), "/v1/api_keys/k1/revoke"],
  ["api_keys_roll", (c) => c.apiKeys.roll("k1"), "/v1/api_keys/k1/roll", {}],
  [
    "agent_onboarding_keys_create",
    (c) => c.apiKeys.agentOnboarding.create(B as never),
    "/v1/agent-onboarding/keys",
    B,
  ],
  [
    "agent_onboarding_keys_get",
    (c) => c.apiKeys.agentOnboarding.get("r1"),
    "/v1/agent-onboarding/keys/r1",
  ],
  [
    "audit_logs_list",
    (c) => c.auditLogs.list({ action: "call.create", limit: 5 }),
    "/v1/audit_logs?action=call.create&limit=5",
  ],
  ["usage_get", (c) => c.usage.get({ ...W, group_by: "meter" }), `/v1/usage?${WQ}&group_by=meter`],
  ["usage_calls_get", (c) => c.usage.callsGet(W), `/v1/usage/calls?${WQ}`],
];

const BILLING: Row[] = [
  [
    "billing_auto_recharge_update",
    (c) => c.billing.autoRechargeUpdate(B as never),
    "/v1/billing/auto_recharge",
    B,
  ],
  ["billing_balance_get", (c) => c.billing.balanceGet(), "/v1/billing/balance"],
  [
    "billing_credit_transfer_create",
    (c) => c.billing.creditTransferCreate(B as never),
    "/v1/billing/transfer",
    B,
  ],
  ["billing_invoice_get", (c) => c.billing.invoiceGet("in 1"), "/v1/billing/invoices/in%201"],
  ["billing_invoice_pdf", (c) => c.billing.invoicePdf("in1"), "/v1/billing/invoices/in1/pdf"],
  [
    "billing_invoices_list",
    (c) => c.billing.invoicesList({ limit: 2 }),
    "/v1/billing/invoices?limit=2",
  ],
  [
    "billing_ledger_list",
    (c) => c.billing.ledgerList({ entry_type: "topup" } as never),
    "/v1/billing/ledger?entry_type=topup",
  ],
  ["billing_limits_get", (c) => c.billing.limitsGet(), "/v1/billing/limits"],
  ["billing_plans_list", (c) => c.billing.plansList(), "/v1/billing/plans"],
  [
    "billing_portal_get",
    (c) => c.billing.portalGet({ return_url: "https://app.test/billing" }),
    "/v1/billing/portal?return_url=https%3A%2F%2Fapp.test%2Fbilling",
  ],
  [
    "billing_subscription_cancel",
    (c) => c.billing.subscriptionCancel(),
    "/v1/billing/subscription",
  ],
  [
    "billing_subscription_create",
    (c) => c.billing.subscriptionCreate(B as never),
    "/v1/billing/subscription",
    B,
  ],
  ["billing_subscription_get", (c) => c.billing.subscriptionGet(), "/v1/billing/subscription"],
  ["billing_topup_create", (c) => c.billing.topupCreate(B as never), "/v1/billing/topup", B],
];

const ANALYSIS: Row[] = [
  ["dispositions_list", (c) => c.analysis.dispositions.list(), "/v1/dispositions"],
  ["dispositions_create", (c) => c.analysis.dispositions.create(B as never), "/v1/dispositions", B],
  [
    "dispositions_update",
    (c) => c.analysis.dispositions.update("won deal", B as never),
    "/v1/dispositions/won%20deal",
    B,
  ],
  ["dispositions_delete", (c) => c.analysis.dispositions.delete("won"), "/v1/dispositions/won"],
  [
    "citation_schemas_list",
    (c) => c.analysis.citationSchemas.list({ limit: 4 }),
    "/v1/citation_schemas?limit=4",
  ],
  [
    "citation_schemas_create",
    (c) => c.analysis.citationSchemas.create(B as never),
    "/v1/citation_schemas",
    B,
  ],
  [
    "citation_schemas_get",
    (c) => c.analysis.citationSchemas.get("cs1"),
    "/v1/citation_schemas/cs1",
  ],
  [
    "citation_schemas_update",
    (c) => c.analysis.citationSchemas.update("cs1", B),
    "/v1/citation_schemas/cs1",
    B,
  ],
  [
    "citation_schemas_delete",
    (c) => c.analysis.citationSchemas.delete("cs1"),
    "/v1/citation_schemas/cs1",
  ],
  ["evals_run", (c) => c.analysis.evals.run(B as never), "/v1/evals/run", B],
  [
    "evals_runs_list",
    (c) => c.analysis.evals.runsList({ call_id: "c1" }),
    "/v1/evals/runs?call_id=c1",
  ],
  ["evals_runs_get", (c) => c.analysis.evals.runsGet("er1"), "/v1/evals/runs/er1"],
  ["evals_setups_list", (c) => c.analysis.evals.setupsList(), "/v1/evals/setups"],
  ["evals_setups_create", (c) => c.analysis.evals.setupsCreate(B as never), "/v1/evals/setups", B],
  ["evals_setups_get", (c) => c.analysis.evals.setupsGet("es1"), "/v1/evals/setups/es1"],
  ["evals_setups_delete", (c) => c.analysis.evals.setupsDelete("es1"), "/v1/evals/setups/es1"],
  [
    "evals_setups_versions_create",
    (c) => c.analysis.evals.setupsVersionsCreate("es1", B as never),
    "/v1/evals/setups/es1/versions",
    B,
  ],
];

const COMPLIANCE: Row[] = [
  [
    "dnc_list",
    (c) => c.compliance.dnc.list({ source: "manual" } as never),
    "/v1/dnc?source=manual",
  ],
  ["dnc_create", (c) => c.compliance.dnc.create(B as never), "/v1/dnc", B],
  ["dnc_check", (c) => c.compliance.dnc.check(B as never), "/v1/dnc/check", B],
  ["dnc_delete", (c) => c.compliance.dnc.delete("+15550100"), `/v1/dnc/${P}`],
  ["dnc_export", (c) => c.compliance.dnc.export(), "/v1/dnc/export"],
  [
    "dnc_import",
    (c) => c.compliance.dnc.import("phone_number\n+15550100\n"),
    "/v1/dnc/import",
    MULTIPART,
  ],
  ["dnc_import_get", (c) => c.compliance.dnc.importGet("im1"), "/v1/dnc/imports/im1"],
];

const ORG: Row[] = [
  ["me_get", (c) => c.org.me(), "/v1/me"],
  ["org_get", (c) => c.org.get(), "/v1/org"],
  ["org_update", (c) => c.org.update(B), "/v1/org", B],
  [
    "org_transfer_ownership",
    (c) => c.org.transferOwnership(B as never),
    "/v1/org/transfer-ownership",
    B,
  ],
  ["org_llm_provider_get", (c) => c.org.llmProvider.get(), "/v1/org/llm-provider"],
  ["org_llm_provider_put", (c) => c.org.llmProvider.put(B as never), "/v1/org/llm-provider", B],
  ["org_llm_provider_delete", (c) => c.org.llmProvider.delete(), "/v1/org/llm-provider"],
  ["org_members_list", (c) => c.org.members.list(), "/v1/org/members"],
  ["org_members_update", (c) => c.org.members.update("u1", B as never), "/v1/org/members/u1", B],
  ["org_members_remove", (c) => c.org.members.remove("u1"), "/v1/org/members/u1"],
  ["org_invitations_list", (c) => c.org.invitations.list(), "/v1/org/members/invitations"],
  [
    "org_invitations_create",
    (c) => c.org.invitations.create(B as never),
    "/v1/org/members/invitations",
    B,
  ],
  [
    "org_invitations_revoke",
    (c) => c.org.invitations.revoke("i1"),
    "/v1/org/members/invitations/i1",
  ],
  ["integrations_list", (c) => c.org.integrations.list(), "/v1/org/integrations"],
  [
    "integrations_start",
    (c) => c.org.integrations.start(B as never),
    "/v1/org/integrations/start",
    B,
  ],
  [
    "integrations_callback",
    (c) => c.org.integrations.callback(B as never),
    "/v1/org/integrations/callback",
    B,
  ],
  [
    "integrations_connect_api_key",
    (c) => c.org.integrations.connectApiKey(B as never),
    "/v1/org/integrations/api-key",
    B,
  ],
  [
    "integrations_connection_get",
    (c) => c.org.integrations.getConnection("c1"),
    "/v1/org/integrations/connections/c1",
  ],
  [
    "integrations_disconnect",
    (c) => c.org.integrations.disconnect("c1"),
    "/v1/org/integrations/connections/c1",
  ],
  [
    "integrations_tool_create",
    (c) => c.org.integrations.createTool("c1", B as never),
    "/v1/org/integrations/connections/c1/tools",
    B,
  ],
  ["org_secrets_list", (c) => c.org.secrets.list(), "/v1/org/secrets"],
  ["org_secrets_get", (c) => c.org.secrets.get("CRM_KEY"), "/v1/org/secrets/CRM_KEY"],
  [
    "org_secrets_put",
    (c) => c.org.secrets.put("CRM_KEY", B as never),
    "/v1/org/secrets/CRM_KEY",
    B,
  ],
  ["org_secrets_delete", (c) => c.org.secrets.delete("CRM_KEY"), "/v1/org/secrets/CRM_KEY"],
  ["org_settings_get", (c) => c.org.settings.get(), "/v1/org/settings"],
  ["org_settings_update", (c) => c.org.settings.update(B as never), "/v1/org/settings", B],
  ["org_sso_get", (c) => c.org.sso.get(), "/v1/org/sso"],
  ["org_sso_put", (c) => c.org.sso.put(B as never), "/v1/org/sso", B],
  ["org_sso_delete", (c) => c.org.sso.delete(), "/v1/org/sso"],
  ["orgs_list", (c) => c.org.subAccounts.list(), "/v1/orgs"],
  ["orgs_create", (c) => c.org.subAccounts.create(B as never), "/v1/orgs/create", B],
  ["orgs_get", (c) => c.org.subAccounts.get("o1"), "/v1/orgs/o1"],
  ["orgs_suspend", (c) => c.org.subAccounts.suspend("o1"), "/v1/orgs/o1/suspend"],
  ["orgs_reactivate", (c) => c.org.subAccounts.reactivate("o1"), "/v1/orgs/o1/reactivate"],
];

const WEBHOOKS: Row[] = [
  ["webhooks_event_types_list", (c) => c.webhooks.eventTypesList(), "/v1/webhooks/event-types"],
  [
    "webhooks_signing_secret_get",
    (c) => c.webhooks.signingSecretGet(),
    "/v1/webhooks/signing-secret",
  ],
  [
    "webhooks_signing_secret_rotate",
    (c) => c.webhooks.signingSecretRotate(),
    "/v1/webhooks/signing-secret/rotate",
  ],
  ["webhooks_cli_secret_get", (c) => c.webhooks.cliSecretGet(), "/v1/webhooks/cli-secret"],
  [
    "events_stream",
    async (c) => {
      const stream = c.webhooks.events({ types: ["call.*", "sms.received"] });
      for await (const event of stream) {
        stream.close();
        return event;
      }
      return undefined;
    },
    "/v1/events/stream?types=call.*%2Csms.received",
    undefined,
    { call_id: "c1" },
  ],
  ["webhooks_endpoints_list", (c) => c.webhooks.endpoints.list(), "/v1/webhooks/endpoints"],
  [
    "webhooks_endpoints_create",
    (c) => c.webhooks.endpoints.create(B as never),
    "/v1/webhooks/endpoints",
    B,
  ],
  [
    "webhooks_endpoints_update",
    (c) => c.webhooks.endpoints.update("e1", B as never),
    "/v1/webhooks/endpoints/e1",
    B,
  ],
  [
    "webhooks_endpoints_delete",
    (c) => c.webhooks.endpoints.delete("e1"),
    "/v1/webhooks/endpoints/e1",
  ],
  [
    "webhooks_endpoints_test",
    (c) => c.webhooks.endpoints.test("e1"),
    "/v1/webhooks/endpoints/e1/test",
  ],
  [
    "webhooks_deliveries_list",
    (c) => c.webhooks.deliveries.list({ status: "failed" } as never),
    "/v1/webhooks/deliveries?status=failed",
  ],
  ["webhooks_deliveries_get", (c) => c.webhooks.deliveries.get("d1"), "/v1/webhooks/deliveries/d1"],
  [
    "webhooks_deliveries_replay",
    (c) => c.webhooks.deliveries.replay("d1"),
    "/v1/webhooks/deliveries/d1/replay",
  ],
];

routeSuite(
  [
    "Analytics",
    "API Keys",
    "Audit Logs",
    "Usage",
    "Billing",
    "Dispositions",
    "Citations",
    "Evals",
    "Compliance",
    "Org",
    "Webhooks",
  ],
  106,
  [...ANALYTICS, ...KEYS_AND_AUDIT, ...BILLING, ...ANALYSIS, ...COMPLIANCE, ...ORG, ...WEBHOOKS],
);
