# @callmodal/sdk — the CallModal TypeScript SDK

The official TypeScript and JavaScript client for the CallModal API. It covers all 340 operations of
the public API, is typed from the OpenAPI document, ships ESM and CommonJS builds with type declarations, and runs
on Node.js ≥ 20, browsers, Deno, Bun, and edge runtimes (it only needs `fetch`, Web Streams, and Web Crypto). It
has no runtime dependencies.

## Install

```sh
npm install @callmodal/sdk
# or: pnpm add @callmodal/sdk · yarn add @callmodal/sdk · bun add @callmodal/sdk
```

Deno imports it straight from npm: `import { CallModalClient } from "npm:@callmodal/sdk";`.

## Authentication

Every request sends an API key as `Authorization: Bearer <api key>`. Create a key in the dashboard under
**Settings → API keys** (guide: https://docs.callmodal.com/quickstart/api-key/) with the scopes your integration
needs, for example `calls:read` and `calls:write`. `cm_live_` keys place real calls; `cm_test_` keys are for
configuration and automated tests.

The client reads the key from `CALLMODAL_API_KEY` and the API origin from `CALLMODAL_BASE_URL` (default
`https://api.callmodal.com`) when `process.env` exists, or takes them as options. Keep API keys on the server:
never ship one to a browser. Browser code uses the widget visitor API, which authenticates with a visitor session
token instead (see below).

```sh
export CALLMODAL_API_KEY=cm_live_...
```

## Quickstart

```ts
import { CallModalClient } from "@callmodal/sdk";

const client = new CallModalClient(); // reads CALLMODAL_API_KEY and CALLMODAL_BASE_URL

const { call_id } = await client.calls.send({
  phone_number: "+14155550123",
  task: "Confirm tomorrow's 3 pm appointment.",
});

const call = await client.calls.get(call_id);
console.info(call.status, call.summary);
```

Runnable scripts for the main flows (send a call, stream its live events, run a batch, test a pathway in chat,
build and search a knowledge base, receive webhooks, paginate) are in the package's `examples/` folder in the
source repository.

## Client

```ts
const client = new CallModalClient({
  apiKey: process.env.CALLMODAL_API_KEY,
  baseURL: "https://api.callmodal.com",
  timeout: 30_000,
  maxRetries: 2,
});
```

| Option           | Default                                           | Meaning                                                |
| ---------------- | ------------------------------------------------- | ------------------------------------------------------ |
| `apiKey`         | `process.env.CALLMODAL_API_KEY`                   | Sent as `Authorization: Bearer …`                      |
| `baseURL`        | `process.env.CALLMODAL_BASE_URL`, then production | API origin                                             |
| `timeout`        | `30000`                                           | Per-attempt timeout in milliseconds                    |
| `maxRetries`     | `2`                                               | Retries after the first attempt (retryable failures)   |
| `orgId`          | —                                                 | Act on behalf of a sub-account (`X-CM-Org-Id`)         |
| `fetch`          | `globalThis.fetch`                                | Custom `fetch` implementation                          |
| `defaultHeaders` | —                                                 | Headers sent with every request (override SDK headers) |

Every method takes `RequestOptions` last: `timeout`, `signal` (an `AbortSignal`), `idempotencyKey`, and
`headers` for that request only. Every request identifies the SDK with `X-CM-Client: callmodal-typescript/<version>`
(browsers forbid setting `User-Agent`); the version is exported as `VERSION`.

```ts
const controller = new AbortController();
const voices = await client.voices.list(
  { language: "en" },
  { timeout: 5_000, signal: controller.signal },
);
```

## Resources

Resources mirror the Python SDK tree in camelCase; each method names its HTTP route in its doc comment, and its
body, query, and result types come from the OpenAPI document. Path ids come first, then the body or query object,
then the options.

| Namespace                                                                                                                                                  | Covers                                                          |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `calls`                                                                                                                                                    | send, list, get, control, stop, transcripts, recordings, events |
| `batches`                                                                                                                                                  | batch calls (JSON and CSV), progress, stop                      |
| `pathways` (`.folders`, `.versions`, `.tests`, `.simulations`)                                                                                             | Conversational Pathways                                         |
| `personas`, `agents` (`.versions`, `.experiments`), `tools`                                                                                                | agent building blocks                                           |
| `knowledge` (`.documents`, `.vectors`), `memory`, `contacts`                                                                                               | knowledge bases and shared memory                               |
| `voices` (`.samples`, `.settings`)                                                                                                                         | voice library, cloning, `speak` / `audioSpeech` audio           |
| `numbers` (`.pools`, `.inbound`, `.sipTrunks`), `accounts`                                                                                                 | numbers, inbound configuration, BYO Telnyx accounts             |
| `sms` (`.conversations`, `.brands`, `.campaigns`, `.tollfreeVerifications`, `.whatsapp`)                                                                   | SMS and carrier registration                                    |
| `widgets` (`.threads`)                                                                                                                                     | the web chat and voice widget, including the visitor API        |
| `analysis` (`.dispositions`, `.citationSchemas`, `.evals`)                                                                                                 | post-call analysis configuration                                |
| `compliance.dnc`                                                                                                                                           | the do-not-call list (CSV import and export)                    |
| `webhooks` (`.endpoints`, `.deliveries`)                                                                                                                   | webhook endpoints, deliveries, signing secret, org event stream |
| `billing`, `usage`, `analytics`                                                                                                                            | balance, subscriptions, invoices, ledger, usage, reports        |
| `org` (`.llmProvider`, `.members`, `.invitations`, `.secrets`, `.settings`, `.sso`, `.subAccounts`), `apiKeys` (`.agentOnboarding`), `auditLogs`, `health` | organisation administration                                     |

### One example per resource

The snippets below assume `const client = new CallModalClient();` and ids from earlier calls.

**calls** — send, steer, and read calls.

```ts
const sent = await client.calls.send({
  phone_number: "+14155550123",
  task: "Say hello.",
  record: true,
});
const text = await client.calls.transcript(sent.call_id, { format: "text" }); // "json" (default), "srt", "vtt"
await client.calls.stop(sent.call_id);
```

**batches** — many calls with shared settings.

```ts
const batch = await client.batches.create({
  label: "Reminders",
  global: { task: "Remind the person of their appointment tomorrow." },
  call_objects: [{ phone_number: "+14155550123" }, { phone_number: "+14155550124" }],
});
const progress = await client.batches.get(batch.batch_id);
```

**pathways** — Conversational Pathways, their versions, and chat testing.

```ts
const versions = await client.pathways.versions.list(pathwayId);
const chat = await client.pathways.chatCreate({ pathway_id: pathwayId });
const reply = await client.pathways.chatSend(chat.chat_id, { message: "What are your hours?" });
```

**personas** — reusable agent configurations.

```ts
const persona = await client.personas.create({
  name: "Scheduling assistant",
  config: { name: "Maya", prompt: "Help the caller book, move, or cancel a cleaning appointment." },
});
await client.personas.publish(persona.persona_id, {}); // publishes the draft
```

**agents** — versioned agents, environment pins, and experiments.

```ts
const agent = await client.agents.create({
  name: "Front desk",
  description: "Answers the main line.",
});
for await (const item of client.agents.list()) console.info(item.agent_id, item.name);
```

**tools** — HTTP tools the agent can call during a conversation.

```ts
const tool = await client.tools.create({
  name: "check_order",
  description: "Look up an order's delivery status by order number.",
  url: "https://shop.test/orders/status",
  method: "POST",
  input_schema: { type: "object", properties: { order_number: { type: "string" } } },
});
```

**knowledge** — knowledge bases from text, files, and web pages (ingestion runs in the background; wait until
the base's `status` is `COMPLETED` before searching).

```ts
const { kb } = await client.knowledge.text({
  name: "Returns",
  text: "Returns are accepted within 30 days.",
});
const hits = await client.knowledge.search(kb.id, { query: "How long can I return items?" });
```

**memory** and **contacts** — what agents remember about callers.

```ts
const memory = await client.memory.create({ phone_number: "+14155550123", name: "Jordan" });
const { context } = await client.memory.context(memory.id);
const contact = await client.contacts.create({ phone_number: "+14155550123", name: "Jordan" });
```

**voices** — the voice library, cloning, and text to speech.

```ts
const { voices } = await client.voices.list({ language: "en" });
const audio = await client.voices.speak({ text: "Hello!", voice: "Karen" }); // ArrayBuffer
```

**numbers** — search, buy, and configure phone numbers.

```ts
const { numbers } = await client.numbers.available({ country_code: "US", area_code: "415" });
const purchased = await client.numbers.purchase({ phone_number: "+14155550199" });
const inbound = await client.numbers.inbound.list();
```

**accounts** — bring your own Telnyx account.

```ts
const accounts = await client.accounts.list();
```

**sms** — text messages and conversations.

```ts
await client.sms.send({
  user_number: "+14155550123",
  agent_number: "+14155550199",
  agent_message: "Hi, this is Ava. Reply here to reschedule.",
});
const conversations = await client.sms.conversations.list();
```

**widgets** — the embeddable chat and voice widget.

```ts
const widget = await client.widgets.create({ name: "Website", pathway_id: pathwayId });
const { html } = await client.widgets.embedCode(widget.widget_id);
```

**analysis** — dispositions, citation schemas, and evals.

```ts
await client.analysis.dispositions.create({
  tag: "appointment_booked",
  description: "A time was agreed.",
});
const schemas = await client.analysis.citationSchemas.list();
```

**compliance** — the do-not-call list.

```ts
await client.compliance.dnc.create({
  phone_number: "+14155550123",
  reason: "Caller asked not to be called.",
});
const { results } = await client.compliance.dnc.check({ phone_numbers: ["+14155550123"] });
```

**webhooks** — org webhook endpoints, deliveries, and the signing secret.

```ts
const endpoint = await client.webhooks.endpoints.create({
  url: "https://shop.test/webhooks/callmodal",
  event_types: ["call.completed"],
});
const eventTypes = await client.webhooks.eventTypesList();
```

**billing**, **usage**, and **analytics** — money and reports.

```ts
const balance = await client.billing.balanceGet();
const range = { from: "2026-12-01T00:00:00Z", to: "2026-12-31T00:00:00Z" }; // date-times with a time zone
const usage = await client.usage.get(range);
const overview = await client.analytics.overview(range);
```

**org**, **apiKeys**, **auditLogs**, and **health** — administration.

```ts
const me = await client.org.me();
const key = await client.apiKeys.create({
  name: "Zapier integration",
  scopes: ["calls:read", "calls:write"],
});
const recent = await client.auditLogs.list({ action: "api_key.create" });
const status = await client.health.get();
```

## Pagination

Cursor-paginated lists return a `PagePromise`: `await` it for the first page, or iterate every item of every page
with `for await` (the first page is fetched once).

```ts
const page = await client.auditLogs.list({ limit: 50 });
console.info(page.data, page.hasMore, page.nextCursor); // page.nextPage() fetches the next one

for await (const delivery of client.webhooks.deliveries.list({ status: "failed" })) {
  await client.webhooks.deliveries.replay(delivery.id);
}
```

`calls.list` keeps the compat body (`{calls, next_cursor, total_count}`): `await` gives the first page with its
`total_count`, `for await` yields every call. Other compat lists (`pathways.list`, `tools.list`, `voices.list`, …)
return their single page.

## Errors

Failed requests reject with a subclass of `APIError` carrying `status`, `code`, `message`, `field`,
`requestId`, and the parsed `body`:

| Status | Class                      |
| ------ | -------------------------- |
| 400    | `BadRequestError`          |
| 401    | `AuthenticationError`      |
| 402    | `InsufficientCreditsError` |
| 403    | `PermissionDeniedError`    |
| 404    | `NotFoundError`            |
| 409    | `ConflictError`            |
| 429    | `RateLimitError`           |
| 5xx    | `InternalServerError`      |
| other  | `APIError`                 |

Network failures are `APIConnectionError` and timeouts `APITimeoutError` (a subclass of it); every error extends
`CallModalError`. A failed webhook signature check is a `WebhookVerificationError`.

```ts
import { NotFoundError, RateLimitError } from "@callmodal/sdk";

try {
  await client.pathways.get("missing");
} catch (error) {
  if (error instanceof NotFoundError) console.info(error.code, error.requestId);
  else if (error instanceof RateLimitError) console.info("slow down", error.status);
  else throw error;
}
```

## Retries, timeouts, idempotency

Connection errors, timeouts, 408, 409 `IDEMPOTENCY_IN_PROGRESS`, 429, 500, 502, 503, and 504 are retried up to
`maxRetries` times (default 2) with full-jitter exponential backoff from 0.5 s, capped at 8 s. A `Retry-After` of
up to 60 seconds replaces the backoff delay. `timeout` applies to each attempt. A request aborted through your
`signal` rejects with the signal's reason and is never retried.

Every POST carries an `Idempotency-Key`, generated once per method call (before the retry loop) unless you pass
your own, so a retried POST never acts twice. Pass the same key to make your own retries safe too:

```ts
await client.calls.send(
  { phone_number: "+14155550123", task: "Say hello." },
  { idempotencyKey: "order-1234-confirmation" },
);
```

## Event streams

Server-sent event streams reconnect after a dropped connection and resume with `Last-Event-ID`; `close()` (or the
caller's `signal`) ends them.

```ts
for await (const event of client.calls.events(callId)) {
  console.info(event.type, event.message);
}

const stream = client.webhooks.events({ types: ["call.*", "sms.received"] });
for await (const event of stream) {
  console.info(event.type, event.data); // the event envelope
}
```

## Uploads, audio, files

File arguments accept a `Blob`/`File`, a `Uint8Array`/`ArrayBuffer`, text, or `{ filename, content,
contentType? }`; content types are guessed from file names.

```ts
await client.compliance.dnc.import("phone_number\n+14155550123\n"); // sent as dnc.csv (text/csv)
const csv = await client.compliance.dnc.export(); // CSV text
const audio = await client.voices.speak({ text: "Hello!", voice: "Karen" }); // ArrayBuffer
const pdfUrl = await client.billing.invoicePdf(invoiceId); // the redirect's Location, never followed
```

## Webhooks

Verify every delivery against the raw body bytes, before parsing JSON. `webhooks.constructEvent` verifies and
returns the event tagged by its kind: `envelope` (org events), `batch_status`, `live` (live call events), or
`call` (the post-call Call Object).

```ts
import { WebhookVerificationError, webhooks } from "@callmodal/sdk";

export async function handle(request: Request): Promise<Response> {
  const rawBody = new Uint8Array(await request.arrayBuffer());
  try {
    const { kind, event } = await webhooks.constructEvent(
      rawBody,
      request.headers,
      process.env.CALLMODAL_WEBHOOK_SECRET ?? "",
    );
    if (kind === "envelope" && event.type === "call.completed") {
      // handle the completed call
    }
    return new Response(null, { status: 204 });
  } catch (error) {
    if (error instanceof WebhookVerificationError)
      return new Response("bad signature", { status: 400 });
    throw error;
  }
}
```

`webhooks.verify(rawBody, headers, secret, { toleranceSeconds })` checks `X-CM-Signature` (HMAC-SHA256 over
`{t}.{body}`; any `v1` signature matches, so deliveries keep verifying during a secret rotation; 300 s tolerance by
default) or the compat `X-Webhook-Signature`, and returns the parsed JSON. Both helpers use Web Crypto, so they
work in edge runtimes. `headers` is a `Headers` object or a plain record.

## TypeScript types

Bodies, query parameters, and results are typed from the OpenAPI document; there is no runtime validation, so a
field the document does not know needs a cast. The helper types are exported for your own code:

```ts
import type { JsonBody, JsonResult, PageItem, QueryParams, components } from "@callmodal/sdk";

type SendCall = JsonBody<"calls_send">; // request body of an operationId
type CallsQuery = QueryParams<"calls_list">; // query parameters
type Persona = JsonResult<"personas_get">; // the result, unwrapped from its envelope
type Agent = PageItem<"agents_list">; // the item type of a paginated list
type CallObject = components["schemas"]["CallObject"]; // any schema of the document
```

The main views are also exported by name (`CallObject`, `SendCallRequest`, `PersonaView`, `AgentView`,
`WebhookEndpointView`, …), together with every resource class.

## Widget visitor API

The visitor endpoints of `client.widgets` (`sessionCreate`, `messagesList`, `messageCreate`) authenticate with
the visitor's `sessionToken` instead of the API key, so they can run in the browser. `origin` is only for
server-side runtimes; browsers send `Origin` themselves.

```ts
const visitorClient = new CallModalClient(); // no API key in the browser
const session = await visitorClient.widgets.sessionCreate({
  public_key: widgetPublicKey,
  page_url: window.location.href,
});
await visitorClient.widgets.messageCreate({ text: "Hi!" }, { sessionToken: session.token });
```

## Runtime support

| Runtime                      | Support                                                        |
| ---------------------------- | -------------------------------------------------------------- |
| Node.js ≥ 20                 | ESM (`import`) and CommonJS (`require`)                        |
| Browsers                     | ESM through a bundler; keep API keys server-side               |
| Deno, Bun                    | `npm:@callmodal/sdk` / `bun add @callmodal/sdk`                |
| Edge runtimes                | uses only `fetch`, Web Streams, and Web Crypto                 |
| Older Node.js (18 and below) | not supported: Web Crypto is not a global there without a flag |

Pass `fetch` to use another HTTP implementation (for example a proxy-aware one).

## Versioning

The package follows semantic versioning, independently of the API version; the release notes are in
`CHANGELOG.md`. While the version is below 1.0, a minor release may contain breaking changes.

## Development

```sh
corepack pnpm --filter @callmodal/sdk run lint|typecheck|test|build
corepack pnpm --filter @callmodal/sdk run gen:api       # after make openapi
corepack pnpm --filter @callmodal/sdk run coverage:api  # SDK methods vs OpenAPI operations
```

`tests/coverage.test.ts` proves every operationId of `openapi/openapi.json` is reachable from the client, and
`scripts/api-coverage.mjs` prints the same comparison per tag (no build needed). The examples typecheck with
the package (`tsconfig.json` maps `@callmodal/sdk` to `src/`); to run one, build first, then
`node examples/send-call.ts +14155550123` (Node.js ≥ 22.18 runs TypeScript directly). The stack suite
(`tests/integration/`) runs from `tests_e2e/test_sdk_typescript.py` against the compose stack.

Releasing: add a changeset with every user-visible change (`corepack pnpm changeset`); `corepack pnpm changeset
version` bumps `package.json` and this `CHANGELOG.md` (`VERSION` follows `package.json` automatically). Publishing
runs in GitHub Actions only (`.github/workflows/release-sdks.yml`, manual dispatch, dry run by default) with npm
trusted publishing and provenance; see `RELEASE_AUDIT.md` for the checklist.
