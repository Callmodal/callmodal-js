# Changelog

## 0.1.1 (2026-12-28)

- The SDK covers all 340 operations of the public API; 0.1.0 covered 322. New: WhatsApp messages and SIP trunks.
- Corrected the project links, which in 0.1.0 named the wrong repository (`callmodal-typescript`): they now point to
  `github.com/Callmodal/callmodal-js`.

## 0.1.0 (2026-12-26)

First release of `@callmodal/sdk`, the TypeScript SDK.

- `CallModalClient`: API key and base URL from the environment, `orgId` for sub-accounts, per-request
  `timeout`, `signal`, `headers`, and `idempotencyKey`; an automatic `Idempotency-Key` on every POST; retries with
  full-jitter exponential backoff and `Retry-After`; typed errors for every status of the error catalog.
- Request bodies, query parameters, and results typed from `openapi/openapi.json` (`JsonBody`, `QueryParams`,
  `JsonResult`, `PageItem`), with the main views exported by name.
- Resources covering all 322 operations of the public API: calls, batches, pathways, personas, agents, tools,
  knowledge, voices, numbers, accounts, sms, widgets, memory, contacts, analysis, compliance, webhooks, billing,
  usage, analytics, org, apiKeys, auditLogs, health.
- Cursor pages (`PagePromise` / `CursorPage`) to `await` or iterate with `for await`, and the compat call list.
- Server-sent event streams with `Last-Event-ID` resume: `calls.events` (live call events) and `webhooks.events`
  (the org's envelope events).
- Multipart uploads (DNC and batch CSVs, knowledge documents, voice samples), audio as `ArrayBuffer`, CSV exports
  as text, and `billing.invoicePdf` returning the redirect's `Location` without following it.
- `webhooks.verify` and `webhooks.constructEvent` (Web Crypto) for `X-CM-Signature`, with secret rotation, and the
  compat `X-Webhook-Signature`.
- ESM and CommonJS builds with type declarations; runs on Node.js ≥ 20, browsers, Deno, Bun, and edge runtimes.
- `numbers.purchase` / `numbers.purchaseV1` resolve to `NumberPurchase`, the 200 `NumberPurchasedResponse` or the
  202 `NumberOrderPendingResponse` (carrier order still pending).
- `webhooks.cliSecretGet()`: the caller's derived `cm webhooks listen` secret (`whsec_cli_...`,
  `GET /v1/webhooks/cli-secret`).
- `apiKeys.agentOnboarding.get(requestId, { pollSecret })` sends the `poll_secret` of the `create` answer as the
  `X-Poll-Secret` header the API requires.
- Operations whose only success answer is a 202 have typed results: `analysis.evals.run` resolves to `EvalRunsStarted`
  and `compliance.dnc.import` to the started import (both were `unknown`).
