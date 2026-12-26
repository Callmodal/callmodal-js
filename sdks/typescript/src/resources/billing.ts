/**
 * `client.billing` (tag Billing): balance, top-ups, auto-recharge, subscriptions, invoices, the ledger, plan limits,
 * the customer portal, and credit transfers to sub-accounts (specs/22). Method names are the operationIds minus
 * `billing_`, in camelCase, as in the Python SDK.
 */
import { defineOperations } from "../core/operations.js";
import type { PagePromise } from "../core/pagination.js";
import type { RequestOptions } from "../core/request.js";
import type { components } from "../schema.js";
import { APIResource, pathOf } from "./base.js";
import type { JsonBody, JsonResult, QueryParams } from "./types.js";

export type BalanceView = components["schemas"]["BalanceView"];
export type CheckoutView = components["schemas"]["CheckoutView"];
export type InvoiceView = components["schemas"]["InvoiceView"];
export type LedgerEntryView = components["schemas"]["LedgerEntryView"];
export type PlanView = components["schemas"]["PlanView"];
export type SubscriptionView = components["schemas"]["SubscriptionView"];

export const BILLING_OPERATIONS = defineOperations({
  billing_auto_recharge_update: "billing.autoRechargeUpdate",
  billing_balance_get: "billing.balanceGet",
  billing_credit_transfer_create: "billing.creditTransferCreate",
  billing_invoice_get: "billing.invoiceGet",
  billing_invoice_pdf: "billing.invoicePdf",
  billing_invoices_list: "billing.invoicesList",
  billing_ledger_list: "billing.ledgerList",
  billing_limits_get: "billing.limitsGet",
  billing_plans_list: "billing.plansList",
  billing_portal_get: "billing.portalGet",
  billing_subscription_cancel: "billing.subscriptionCancel",
  billing_subscription_create: "billing.subscriptionCreate",
  billing_subscription_get: "billing.subscriptionGet",
  billing_topup_create: "billing.topupCreate",
});

const INVOICE = "/v1/billing/invoices/{invoice_id}";
const SUBSCRIPTION = "/v1/billing/subscription";

export class BillingResource extends APIResource {
  /** `PUT /v1/billing/auto_recharge`: turn auto-recharge on or off and set its threshold and amount. */
  autoRechargeUpdate(
    body: JsonBody<"billing_auto_recharge_update">,
    options?: RequestOptions,
  ): Promise<JsonResult<"billing_auto_recharge_update">> {
    return this.httpPut("/v1/billing/auto_recharge", body, options);
  }

  /** `GET /v1/billing/balance`: the prepaid balance and the auto-recharge settings. */
  balanceGet(options?: RequestOptions): Promise<BalanceView> {
    return this.httpGet("/v1/billing/balance", undefined, options);
  }

  /** `POST /v1/billing/transfer`: move credits between the org and one of its sub-accounts. */
  creditTransferCreate(
    body: JsonBody<"billing_credit_transfer_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"billing_credit_transfer_create">> {
    return this.httpPost("/v1/billing/transfer", body, options);
  }

  /** `GET /v1/billing/invoices/{invoice_id}`: an invoice with its lines. */
  invoiceGet(
    invoiceId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"billing_invoice_get">> {
    return this.httpGet(pathOf(INVOICE, invoiceId), undefined, options);
  }

  /**
   * `GET /v1/billing/invoices/{invoice_id}/pdf`: the short-lived URL of the invoice PDF (the `Location` of the 302
   * answer; the redirect is never followed, so the API key is not sent to the file host).
   */
  invoicePdf(invoiceId: string, options?: RequestOptions): Promise<string> {
    const spec = {
      method: "GET",
      path: pathOf(`${INVOICE}/pdf`, invoiceId),
      accept: "redirect",
    } as const;
    return this.call<string>(spec, options);
  }

  /** `GET /v1/billing/invoices`: the org's invoices, page after page. */
  invoicesList(
    params: QueryParams<"billing_invoices_list"> = {},
    options?: RequestOptions,
  ): PagePromise<InvoiceView> {
    return this.httpPage("/v1/billing/invoices", params, options);
  }

  /** `GET /v1/billing/ledger`: balance movements (`entry_type`, `from`, `to`), page after page. */
  ledgerList(
    params: QueryParams<"billing_ledger_list"> = {},
    options?: RequestOptions,
  ): PagePromise<LedgerEntryView> {
    return this.httpPage("/v1/billing/ledger", params, options);
  }

  /** `GET /v1/billing/limits`: the plan's limits (concurrency, daily calls, ...) and current use. */
  limitsGet(options?: RequestOptions): Promise<JsonResult<"billing_limits_get">> {
    return this.httpGet("/v1/billing/limits", undefined, options);
  }

  /** `GET /v1/billing/plans`: the plans the org can subscribe to. */
  plansList(options?: RequestOptions): Promise<PlanView[]> {
    return this.httpGet("/v1/billing/plans", undefined, options);
  }

  /** `GET /v1/billing/portal`: a customer-portal session URL that comes back to `return_url`. */
  portalGet(
    params: QueryParams<"billing_portal_get">,
    options?: RequestOptions,
  ): Promise<JsonResult<"billing_portal_get">> {
    return this.httpGet("/v1/billing/portal", params, options);
  }

  /** `DELETE /v1/billing/subscription`: cancel the subscription (at period end unless the body says otherwise). */
  subscriptionCancel(
    body?: JsonBody<"billing_subscription_cancel">,
    options?: RequestOptions,
  ): Promise<SubscriptionView> {
    const spec = body === undefined ? {} : { json: body };
    return this.call<SubscriptionView>({ method: "DELETE", path: SUBSCRIPTION, ...spec }, options);
  }

  /** `POST /v1/billing/subscription`: subscribe: a checkout session, or the subscription when no payment step is needed. */
  subscriptionCreate(
    body: JsonBody<"billing_subscription_create">,
    options?: RequestOptions,
  ): Promise<CheckoutView | SubscriptionView> {
    return this.httpPost(SUBSCRIPTION, body, options);
  }

  /** `GET /v1/billing/subscription`: the current subscription, or `null` when the org has none. */
  subscriptionGet(options?: RequestOptions): Promise<SubscriptionView | null> {
    return this.httpGet(SUBSCRIPTION, undefined, options);
  }

  /** `POST /v1/billing/topup`: a checkout session that adds prepaid credits. */
  topupCreate(
    body: JsonBody<"billing_topup_create">,
    options?: RequestOptions,
  ): Promise<CheckoutView> {
    return this.httpPost("/v1/billing/topup", body, options);
  }
}
