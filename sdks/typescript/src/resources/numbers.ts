/**
 * `client.numbers` (tags Numbers, Inbound): number search and purchase, number pools under `client.numbers.pools`,
 * SIP trunks under `client.numbers.sipTrunks`, and the org's inbound numbers with their call and SMS configuration
 * under `client.numbers.inbound` (specs/16).
 */
import { defineOperations } from "../core/operations.js";
import type { PagePromise } from "../core/pagination.js";
import type { RequestOptions } from "../core/request.js";
import type { components } from "../schema.js";
import { APIResource, pathOf, type EncryptedKeyOptions } from "./base.js";
import type { JsonBody, JsonResult, PageItem, QueryParams } from "./types.js";

/** A purchase's answer: the configured number (200) or the carrier order still pending (202). */
export type NumberPurchase =
  | components["schemas"]["NumberPurchasedResponse"]
  | components["schemas"]["NumberOrderPendingResponse"];

export const NUMBERS_OPERATIONS = defineOperations({
  numbers_available: "numbers.available",
  numbers_purchase: "numbers.purchase",
  numbers_purchase_v1: "numbers.purchaseV1",
  number_pools_list: "numbers.pools.list",
  number_pools_create: "numbers.pools.create",
  number_pools_delete: "numbers.pools.delete",
  number_pools_get: "numbers.pools.get",
  number_pools_update: "numbers.pools.update",
  number_pools_members_add: "numbers.pools.membersAdd",
  number_pools_members_delete: "numbers.pools.membersDelete",
  inbound_list: "numbers.inbound.list",
  inbound_insert: "numbers.inbound.insert",
  inbound_delete: "numbers.inbound.delete",
  inbound_get: "numbers.inbound.get",
  inbound_update: "numbers.inbound.update",
  inbound_release: "numbers.inbound.release",
  inbound_update_label: "numbers.inbound.updateLabel",
  inbound_update_label_v1: "numbers.inbound.updateLabelV1",
  inbound_sms_get: "numbers.inbound.smsGet",
  inbound_sms_update: "numbers.inbound.smsUpdate",
  sip_trunks_list: "numbers.sipTrunks.list",
  sip_trunks_create: "numbers.sipTrunks.create",
  sip_trunks_get: "numbers.sipTrunks.get",
  sip_trunks_update: "numbers.sipTrunks.update",
  sip_trunks_delete: "numbers.sipTrunks.delete",
  sip_trunks_check: "numbers.sipTrunks.check",
  sip_trunks_numbers_add: "numbers.sipTrunks.addNumbers",
  sip_trunks_rotate_password: "numbers.sipTrunks.rotatePassword",
  sip_trunks_twilio_numbers: "numbers.sipTrunks.twilioNumbers",
});

const POOL = "/v1/number_pools/{pool_id}";
const INBOUND = "/v1/inbound/{phone_number}";
const TRUNKS = "/v1/sip_trunks";
const TRUNK = "/v1/sip_trunks/{trunk_id}";

/** `client.numbers.pools`: number pools that rotate caller IDs (specs/16 §6). */
export class NumberPoolsResource extends APIResource {
  /** `GET /v1/number_pools`: every pool, page after page. */
  list(
    params: QueryParams<"number_pools_list"> = {},
    options?: RequestOptions,
  ): PagePromise<PageItem<"number_pools_list">> {
    return this.httpPage("/v1/number_pools", params, options);
  }

  /** `POST /v1/number_pools`: create a pool. */
  create(
    body: JsonBody<"number_pools_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"number_pools_create">> {
    return this.httpPost("/v1/number_pools", body, options);
  }

  /** `DELETE /v1/number_pools/{pool_id}`: delete a pool (its numbers stay). */
  delete(poolId: string, options?: RequestOptions): Promise<JsonResult<"number_pools_delete">> {
    return this.httpDelete(pathOf(POOL, poolId), undefined, options);
  }

  /** `GET /v1/number_pools/{pool_id}`: a pool with its members. */
  get(poolId: string, options?: RequestOptions): Promise<JsonResult<"number_pools_get">> {
    return this.httpGet(pathOf(POOL, poolId), undefined, options);
  }

  /** `PATCH /v1/number_pools/{pool_id}`: change a pool's settings. */
  update(
    poolId: string,
    body: JsonBody<"number_pools_update">,
    options?: RequestOptions,
  ): Promise<JsonResult<"number_pools_update">> {
    return this.httpPatch(pathOf(POOL, poolId), body, options);
  }

  /** `POST /v1/number_pools/{pool_id}/members`: add numbers to a pool. */
  membersAdd(
    poolId: string,
    body: JsonBody<"number_pools_members_add">,
    options?: RequestOptions,
  ): Promise<JsonResult<"number_pools_members_add">> {
    return this.httpPost(pathOf(`${POOL}/members`, poolId), body, options);
  }

  /** `DELETE /v1/number_pools/{pool_id}/members/{phone_number}`: remove one number from a pool. */
  membersDelete(
    poolId: string,
    phoneNumber: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"number_pools_members_delete">> {
    const path = pathOf(`${POOL}/members/{phone_number}`, poolId, phoneNumber);
    return this.httpDelete(path, undefined, options);
  }
}

/** `client.numbers.inbound`: the org's numbers and what answers them (specs/16 §5). */
export class InboundNumbersResource extends APIResource {
  /** `GET /v1/inbound`: the org's numbers (`limit`, `label`, `capability`). */
  list(
    params: QueryParams<"inbound_list"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"inbound_list">> {
    return this.httpGet("/v1/inbound", params, options);
  }

  /** `POST /v1/inbound/insert`: import numbers from a BYO Telnyx account. */
  insert(
    body: JsonBody<"inbound_insert">,
    options?: RequestOptions,
  ): Promise<JsonResult<"inbound_insert">> {
    return this.httpPost("/v1/inbound/insert", body, options);
  }

  /** `POST /v1/inbound/delete`: remove an imported number from the org. */
  delete(
    body: JsonBody<"inbound_delete">,
    options?: RequestOptions,
  ): Promise<JsonResult<"inbound_delete">> {
    return this.httpPost("/v1/inbound/delete", body, options);
  }

  /** `GET /v1/inbound/{phone_number}`: one number with its inbound configuration. */
  get(phoneNumber: string, options?: RequestOptions): Promise<JsonResult<"inbound_get">> {
    return this.httpGet(pathOf(INBOUND, phoneNumber), undefined, options);
  }

  /** `POST /v1/inbound/{phone_number}`: change what answers the number. */
  update(
    phoneNumber: string,
    body: JsonBody<"inbound_update">,
    options?: RequestOptions,
  ): Promise<JsonResult<"inbound_update">> {
    return this.httpPost(pathOf(INBOUND, phoneNumber), body, options);
  }

  /** `POST /v1/inbound/{phone_number}/release`: release a purchased number back to the carrier. */
  release(phoneNumber: string, options?: RequestOptions): Promise<JsonResult<"inbound_release">> {
    return this.httpPost(pathOf(`${INBOUND}/release`, phoneNumber), undefined, options);
  }

  /** `POST /inbound/update_label`: set a number's label (compat path). */
  updateLabel(
    body: JsonBody<"inbound_update_label">,
    options?: RequestOptions,
  ): Promise<JsonResult<"inbound_update_label">> {
    return this.httpPost("/inbound/update_label", body, options);
  }

  /** `POST /v1/inbound/update_label`: set a number's label. */
  updateLabelV1(
    body: JsonBody<"inbound_update_label_v1">,
    options?: RequestOptions,
  ): Promise<JsonResult<"inbound_update_label_v1">> {
    return this.httpPost("/v1/inbound/update_label", body, options);
  }

  /** `GET /v1/inbound/{phone_number}/sms`: the number's SMS capability and reply configuration. */
  smsGet(phoneNumber: string, options?: RequestOptions): Promise<JsonResult<"inbound_sms_get">> {
    return this.httpGet(pathOf(`${INBOUND}/sms`, phoneNumber), undefined, options);
  }

  /** `POST /v1/inbound/{phone_number}/sms`: enable SMS on the number or change its replies. */
  smsUpdate(
    phoneNumber: string,
    body: JsonBody<"inbound_sms_update">,
    options?: RequestOptions,
  ): Promise<JsonResult<"inbound_sms_update">> {
    return this.httpPost(pathOf(`${INBOUND}/sms`, phoneNumber), body, options);
  }
}

/** `client.numbers.sipTrunks`: SIP trunks to your own PBX or carrier. */
export class NumberSipTrunksResource extends APIResource {
  /** `GET /v1/sip_trunks`: every trunk, newest first. */
  list(options?: RequestOptions): Promise<JsonResult<"sip_trunks_list">> {
    return this.httpGet(TRUNKS, undefined, options);
  }

  /** `POST /v1/sip_trunks`: create a trunk; `credentials.password` is returned only in this answer. */
  create(
    body: JsonBody<"sip_trunks_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"sip_trunks_create">> {
    return this.httpPost(TRUNKS, body, options);
  }

  /** `GET /v1/sip_trunks/{trunk_id}`: a trunk with its numbers. */
  get(trunkId: string, options?: RequestOptions): Promise<JsonResult<"sip_trunks_get">> {
    return this.httpGet(pathOf(TRUNK, trunkId), undefined, options);
  }

  /** `PATCH /v1/sip_trunks/{trunk_id}`: rename a trunk or change where its outbound calls go. */
  update(
    trunkId: string,
    body: JsonBody<"sip_trunks_update">,
    options?: RequestOptions,
  ): Promise<JsonResult<"sip_trunks_update">> {
    return this.httpPatch(pathOf(TRUNK, trunkId), body, options);
  }

  /** `DELETE /v1/sip_trunks/{trunk_id}`: delete a trunk without numbers or active calls. */
  delete(trunkId: string, options?: RequestOptions): Promise<JsonResult<"sip_trunks_delete">> {
    return this.httpDelete(pathOf(TRUNK, trunkId), undefined, options);
  }

  /** `POST /v1/sip_trunks/{trunk_id}/check`: check the trunk's setup without placing a call. */
  check(trunkId: string, options?: RequestOptions): Promise<JsonResult<"sip_trunks_check">> {
    return this.httpPost(pathOf(`${TRUNK}/check`, trunkId), undefined, options);
  }

  /** `POST /v1/sip_trunks/{trunk_id}/numbers`: add numbers you own to the trunk. */
  addNumbers(
    trunkId: string,
    body: JsonBody<"sip_trunks_numbers_add">,
    options?: RequestOptions,
  ): Promise<JsonResult<"sip_trunks_numbers_add">> {
    return this.httpPost(pathOf(`${TRUNK}/numbers`, trunkId), body, options);
  }

  /** `POST /v1/sip_trunks/{trunk_id}/rotate_password`: replace the password; the new one is returned only here. */
  rotatePassword(
    trunkId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"sip_trunks_rotate_password">> {
    return this.httpPost(pathOf(`${TRUNK}/rotate_password`, trunkId), undefined, options);
  }

  /** `POST /v1/sip_trunks/{trunk_id}/twilio_numbers`: the numbers of your Twilio account (its key is not stored). */
  twilioNumbers(
    trunkId: string,
    body: JsonBody<"sip_trunks_twilio_numbers">,
    options?: RequestOptions,
  ): Promise<JsonResult<"sip_trunks_twilio_numbers">> {
    return this.httpPost(pathOf(`${TRUNK}/twilio_numbers`, trunkId), body, options);
  }
}

export class NumbersResource extends APIResource {
  readonly pools = new NumberPoolsResource(this.transport);
  readonly inbound = new InboundNumbersResource(this.transport);
  readonly sipTrunks = new NumberSipTrunksResource(this.transport);

  /** `GET /v1/numbers/available`: numbers that can be purchased (area code, locality, features, ...). */
  available(
    params: QueryParams<"numbers_available"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"numbers_available">> {
    return this.httpGet("/v1/numbers/available", params, options);
  }

  /** `POST /numbers/purchase`: buy a number (compat path; `encryptedKey` buys on a BYO Telnyx account; 202: order pending). */
  purchase(
    body: JsonBody<"numbers_purchase">,
    options?: EncryptedKeyOptions,
  ): Promise<NumberPurchase> {
    return this.httpPostWithKey("/numbers/purchase", body, options);
  }

  /** `POST /v1/numbers/purchase`: buy a number (`encryptedKey` buys on a BYO Telnyx account; 202: order pending). */
  purchaseV1(
    body: JsonBody<"numbers_purchase_v1">,
    options?: EncryptedKeyOptions,
  ): Promise<NumberPurchase> {
    return this.httpPostWithKey("/v1/numbers/purchase", body, options);
  }
}
