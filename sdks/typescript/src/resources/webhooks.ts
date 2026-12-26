/**
 * `client.webhooks` (tag Webhooks): webhook endpoints under `client.webhooks.endpoints`, deliveries under
 * `client.webhooks.deliveries`, the signing secret, event types, and the org event stream (specs/19). The signature
 * helpers live in the top-level `webhooks` export, not here.
 */
import { defineOperations } from "../core/operations.js";
import type { PagePromise } from "../core/pagination.js";
import type { RequestOptions } from "../core/request.js";
import type { EventStream, ServerSentEvent } from "../core/streaming.js";
import type { components } from "../schema.js";
import { APIResource, pathOf, type StreamOptions } from "./base.js";
import type { JsonBody, JsonResult, QueryParams } from "./types.js";

/** One org event: the specs/19 §7 envelope, as webhook endpoints receive it. */
export type OrgEvent = components["schemas"]["EnvelopeEventWebhook"];
export type WebhookEndpointView = components["schemas"]["WebhookEndpointView"];
export type WebhookDeliveryView = components["schemas"]["WebhookDeliveryView"];
export type WebhookEventType = components["schemas"]["WebhookEventType"];

export interface OrgEventStreamOptions extends StreamOptions {
  /** Event type globs (`"call.*"`), as a list or a comma-separated string; every type when omitted. */
  types?: string | readonly string[];
}

export const WEBHOOKS_OPERATIONS = defineOperations({
  webhooks_event_types_list: "webhooks.eventTypesList",
  webhooks_signing_secret_get: "webhooks.signingSecretGet",
  webhooks_signing_secret_rotate: "webhooks.signingSecretRotate",
  webhooks_cli_secret_get: "webhooks.cliSecretGet",
  events_stream: "webhooks.events",
  webhooks_endpoints_list: "webhooks.endpoints.list",
  webhooks_endpoints_create: "webhooks.endpoints.create",
  webhooks_endpoints_update: "webhooks.endpoints.update",
  webhooks_endpoints_delete: "webhooks.endpoints.delete",
  webhooks_endpoints_test: "webhooks.endpoints.test",
  webhooks_deliveries_list: "webhooks.deliveries.list",
  webhooks_deliveries_get: "webhooks.deliveries.get",
  webhooks_deliveries_replay: "webhooks.deliveries.replay",
});

const ENDPOINT = "/v1/webhooks/endpoints/{endpoint_id}";
const DELIVERY = "/v1/webhooks/deliveries/{delivery_id}";

function orgEvent(event: ServerSentEvent): OrgEvent {
  return event.json() as OrgEvent;
}

/** `client.webhooks.endpoints`: URLs that receive the org's events. */
export class WebhookEndpointsResource extends APIResource {
  /** `GET /v1/webhooks/endpoints`: every endpoint. */
  list(options?: RequestOptions): Promise<WebhookEndpointView[]> {
    return this.httpGet("/v1/webhooks/endpoints", undefined, options);
  }

  /** `POST /v1/webhooks/endpoints`: add an endpoint with its event type filters. */
  create(
    body: JsonBody<"webhooks_endpoints_create">,
    options?: RequestOptions,
  ): Promise<WebhookEndpointView> {
    return this.httpPost("/v1/webhooks/endpoints", body, options);
  }

  /** `PATCH /v1/webhooks/endpoints/{endpoint_id}`: change an endpoint (URL, types, enabled). */
  update(
    endpointId: string,
    body: JsonBody<"webhooks_endpoints_update">,
    options?: RequestOptions,
  ): Promise<WebhookEndpointView> {
    return this.httpPatch(pathOf(ENDPOINT, endpointId), body, options);
  }

  /** `DELETE /v1/webhooks/endpoints/{endpoint_id}`: remove an endpoint. */
  delete(
    endpointId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"webhooks_endpoints_delete">> {
    return this.httpDelete(pathOf(ENDPOINT, endpointId), undefined, options);
  }

  /** `POST /v1/webhooks/endpoints/{endpoint_id}/test`: send a signed test event and report the answer. */
  test(
    endpointId: string,
    body?: JsonBody<"webhooks_endpoints_test">,
    options?: RequestOptions,
  ): Promise<JsonResult<"webhooks_endpoints_test">> {
    return this.httpPost(pathOf(`${ENDPOINT}/test`, endpointId), body, options);
  }
}

/** `client.webhooks.deliveries`: delivery attempts of webhook events. */
export class WebhookDeliveriesResource extends APIResource {
  /** `GET /v1/webhooks/deliveries`: deliveries (status, event type, call, endpoint), page after page. */
  list(
    params: QueryParams<"webhooks_deliveries_list"> = {},
    options?: RequestOptions,
  ): PagePromise<WebhookDeliveryView> {
    return this.httpPage("/v1/webhooks/deliveries", params, options);
  }

  /** `GET /v1/webhooks/deliveries/{delivery_id}`: a delivery with its attempts. */
  get(
    deliveryId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"webhooks_deliveries_get">> {
    return this.httpGet(pathOf(DELIVERY, deliveryId), undefined, options);
  }

  /** `POST /v1/webhooks/deliveries/{delivery_id}/replay`: deliver the event again. */
  replay(deliveryId: string, options?: RequestOptions): Promise<WebhookDeliveryView> {
    return this.httpPost(pathOf(`${DELIVERY}/replay`, deliveryId), undefined, options);
  }
}

export class WebhooksResource extends APIResource {
  readonly endpoints = new WebhookEndpointsResource(this.transport);
  readonly deliveries = new WebhookDeliveriesResource(this.transport);

  /** `GET /v1/webhooks/event-types`: every event type an endpoint can subscribe to. */
  eventTypesList(options?: RequestOptions): Promise<WebhookEventType[]> {
    return this.httpGet("/v1/webhooks/event-types", undefined, options);
  }

  /** `GET /v1/webhooks/signing-secret`: the secret that signs the org's webhooks. */
  signingSecretGet(options?: RequestOptions): Promise<JsonResult<"webhooks_signing_secret_get">> {
    return this.httpGet("/v1/webhooks/signing-secret", undefined, options);
  }

  /** `POST /v1/webhooks/signing-secret/rotate`: a new secret (only here); the old one keeps signing for 24 h. */
  signingSecretRotate(
    options?: RequestOptions,
  ): Promise<JsonResult<"webhooks_signing_secret_rotate">> {
    return this.httpPost("/v1/webhooks/signing-secret/rotate", undefined, options);
  }

  /**
   * `GET /v1/webhooks/cli-secret`: the caller's `cm webhooks listen` secret (`whsec_cli_...`), derived from the org
   * secret; changes when the org secret is rotated.
   */
  cliSecretGet(options?: RequestOptions): Promise<JsonResult<"webhooks_cli_secret_get">> {
    return this.httpGet("/v1/webhooks/cli-secret", undefined, options);
  }

  /**
   * `GET /v1/events/stream`: the org's new events as they happen (server-sent events), filtered by `types`; resumes
   * with `Last-Event-ID` after a drop (re-read current state after a reconnect).
   */
  events(options: OrgEventStreamOptions = {}): EventStream<OrgEvent> {
    const { types, ...streamOptions } = options;
    const joined = typeof types === "string" || types === undefined ? types : types.join(",");
    const query = joined === undefined ? {} : { types: joined };
    return this.stream(
      { method: "GET", path: "/v1/events/stream", query },
      orgEvent,
      streamOptions,
    );
  }
}
