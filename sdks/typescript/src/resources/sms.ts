/**
 * `client.sms` (tag SMS): outbound messages, agent conversations with human takeover, 10DLC brands and campaigns,
 * toll-free verifications, and WhatsApp (specs/21).
 */
import { defineOperations } from "../core/operations.js";
import type { PagePromise } from "../core/pagination.js";
import type { RequestOptions } from "../core/request.js";
import { APIResource, pathOf } from "./base.js";
import type { JsonBody, JsonResult, PageItem, QueryParams } from "./types.js";

export const SMS_OPERATIONS = defineOperations({
  sms_send: "sms.send",
  sms_webhook_update: "sms.webhookUpdate",
  sms_conversations_list: "sms.conversations.list",
  sms_conversations_get: "sms.conversations.get",
  sms_conversations_delete: "sms.conversations.delete",
  sms_conversations_close: "sms.conversations.close",
  sms_conversations_takeover: "sms.conversations.takeover",
  sms_conversation_messages_list: "sms.conversations.messagesList",
  sms_conversation_messages_send: "sms.conversations.messagesSend",
  tendlc_brands_list: "sms.brands.list",
  tendlc_brands_create: "sms.brands.create",
  tendlc_brands_get: "sms.brands.get",
  tendlc_brands_vetting: "sms.brands.vetting",
  tendlc_campaigns_list: "sms.campaigns.list",
  tendlc_campaigns_create: "sms.campaigns.create",
  tendlc_campaigns_get: "sms.campaigns.get",
  tendlc_campaigns_numbers: "sms.campaigns.numbers",
  tollfree_verifications_create: "sms.tollfreeVerifications.create",
  tollfree_verifications_get: "sms.tollfreeVerifications.get",
  whatsapp_senders_list: "sms.whatsapp.listSenders",
  whatsapp_senders_connect: "sms.whatsapp.connectSender",
  whatsapp_senders_disconnect: "sms.whatsapp.disconnectSender",
  whatsapp_templates_list: "sms.whatsapp.listTemplates",
  whatsapp_recipient_get: "sms.whatsapp.getRecipient",
  whatsapp_consent_update: "sms.whatsapp.updateConsent",
  whatsapp_send: "sms.whatsapp.send",
});

const CONVERSATION = "/v1/sms/conversations/{conversation_id}";
const BRANDS = "/v1/sms/10dlc/brands";
const CAMPAIGNS = "/v1/sms/10dlc/campaigns";
const TOLLFREE = "/v1/sms/tollfree_verifications";
const WHATSAPP = "/v1/sms/whatsapp";

/** `client.sms.conversations`: SMS threads between an agent number and a user. */
export class SmsConversationsResource extends APIResource {
  /** `GET /v1/sms/conversations`: every conversation, page after page (channel, numbers, status filters). */
  list(
    params: QueryParams<"sms_conversations_list"> = {},
    options?: RequestOptions,
  ): PagePromise<PageItem<"sms_conversations_list">> {
    return this.httpPage("/v1/sms/conversations", params, options);
  }

  /** `GET /v1/sms/conversations/{conversation_id}`: a conversation with its recent messages. */
  get(
    conversationId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"sms_conversations_get">> {
    return this.httpGet(pathOf(CONVERSATION, conversationId), undefined, options);
  }

  /** `DELETE /v1/sms/conversations/{conversation_id}`: delete a conversation and its messages. */
  delete(
    conversationId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"sms_conversations_delete">> {
    return this.httpDelete(pathOf(CONVERSATION, conversationId), undefined, options);
  }

  /** `POST /v1/sms/conversations/{conversation_id}/close`: close a conversation (optional `reason`). */
  close(
    conversationId: string,
    body: JsonBody<"sms_conversations_close"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"sms_conversations_close">> {
    return this.httpPost(pathOf(`${CONVERSATION}/close`, conversationId), body, options);
  }

  /** `POST /v1/sms/conversations/{conversation_id}/takeover`: pause (or resume) the agent for a human. */
  takeover(
    conversationId: string,
    body: JsonBody<"sms_conversations_takeover">,
    options?: RequestOptions,
  ): Promise<JsonResult<"sms_conversations_takeover">> {
    return this.httpPost(pathOf(`${CONVERSATION}/takeover`, conversationId), body, options);
  }

  /** `GET /v1/sms/conversations/{conversation_id}/messages`: every message, page after page. */
  messagesList(
    conversationId: string,
    params: QueryParams<"sms_conversation_messages_list"> = {},
    options?: RequestOptions,
  ): PagePromise<PageItem<"sms_conversation_messages_list">> {
    return this.httpPage(pathOf(`${CONVERSATION}/messages`, conversationId), params, options);
  }

  /** `POST /v1/sms/conversations/{conversation_id}/messages`: send a message as a human operator. */
  messagesSend(
    conversationId: string,
    body: JsonBody<"sms_conversation_messages_send">,
    options?: RequestOptions,
  ): Promise<JsonResult<"sms_conversation_messages_send">> {
    return this.httpPost(pathOf(`${CONVERSATION}/messages`, conversationId), body, options);
  }
}

/** `client.sms.brands`: 10DLC brand registrations. */
export class SmsBrandsResource extends APIResource {
  /** `GET /v1/sms/10dlc/brands`: every brand, page after page. */
  list(
    params: QueryParams<"tendlc_brands_list"> = {},
    options?: RequestOptions,
  ): PagePromise<PageItem<"tendlc_brands_list">> {
    return this.httpPage(BRANDS, params, options);
  }

  /** `POST /v1/sms/10dlc/brands`: register a brand. */
  create(
    body: JsonBody<"tendlc_brands_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"tendlc_brands_create">> {
    return this.httpPost(BRANDS, body, options);
  }

  /** `GET /v1/sms/10dlc/brands/{brand_id}`: one brand with its registration state. */
  get(brandId: string, options?: RequestOptions): Promise<JsonResult<"tendlc_brands_get">> {
    return this.httpGet(pathOf(`${BRANDS}/{brand_id}`, brandId), undefined, options);
  }

  /** `POST /v1/sms/10dlc/brands/{brand_id}/vetting`: order external vetting for a brand. */
  vetting(
    brandId: string,
    body: JsonBody<"tendlc_brands_vetting">,
    options?: RequestOptions,
  ): Promise<JsonResult<"tendlc_brands_vetting">> {
    return this.httpPost(pathOf(`${BRANDS}/{brand_id}/vetting`, brandId), body, options);
  }
}

/** `client.sms.campaigns`: 10DLC campaigns and their numbers. */
export class SmsCampaignsResource extends APIResource {
  /** `GET /v1/sms/10dlc/campaigns`: every campaign, page after page (`brand_id` filter). */
  list(
    params: QueryParams<"tendlc_campaigns_list"> = {},
    options?: RequestOptions,
  ): PagePromise<PageItem<"tendlc_campaigns_list">> {
    return this.httpPage(CAMPAIGNS, params, options);
  }

  /** `POST /v1/sms/10dlc/campaigns`: register a campaign under a brand. */
  create(
    body: JsonBody<"tendlc_campaigns_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"tendlc_campaigns_create">> {
    return this.httpPost(CAMPAIGNS, body, options);
  }

  /** `GET /v1/sms/10dlc/campaigns/{campaign_id}`: one campaign with its registration state. */
  get(campaignId: string, options?: RequestOptions): Promise<JsonResult<"tendlc_campaigns_get">> {
    return this.httpGet(pathOf(`${CAMPAIGNS}/{campaign_id}`, campaignId), undefined, options);
  }

  /** `POST /v1/sms/10dlc/campaigns/{campaign_id}/numbers`: assign numbers to a campaign. */
  numbers(
    campaignId: string,
    body: JsonBody<"tendlc_campaigns_numbers">,
    options?: RequestOptions,
  ): Promise<JsonResult<"tendlc_campaigns_numbers">> {
    return this.httpPost(pathOf(`${CAMPAIGNS}/{campaign_id}/numbers`, campaignId), body, options);
  }
}

/** `client.sms.tollfreeVerifications`: toll-free number verification requests. */
export class SmsTollfreeVerificationsResource extends APIResource {
  /** `POST /v1/sms/tollfree_verifications`: submit a verification request. */
  create(
    body: JsonBody<"tollfree_verifications_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"tollfree_verifications_create">> {
    return this.httpPost(TOLLFREE, body, options);
  }

  /** `GET /v1/sms/tollfree_verifications/{request_id}`: a request with its review state. */
  get(
    requestId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"tollfree_verifications_get">> {
    return this.httpGet(pathOf(`${TOLLFREE}/{request_id}`, requestId), undefined, options);
  }
}

/** `client.sms.whatsapp`: WhatsApp senders, templates, consent and messages. */
export class SmsWhatsAppResource extends APIResource {
  /** `GET /v1/sms/whatsapp/senders`: the org's numbers with text messaging and their WhatsApp connection. */
  listSenders(options?: RequestOptions): Promise<JsonResult<"whatsapp_senders_list">> {
    return this.httpGet(`${WHATSAPP}/senders`, undefined, options);
  }

  /** `POST /v1/sms/whatsapp/senders`: connect a number registered for WhatsApp at Telnyx, or refresh its status. */
  connectSender(
    body: JsonBody<"whatsapp_senders_connect">,
    options?: RequestOptions,
  ): Promise<JsonResult<"whatsapp_senders_connect">> {
    return this.httpPost(`${WHATSAPP}/senders`, body, options);
  }

  /** `DELETE /v1/sms/whatsapp/senders/{phone_number}`: stop using WhatsApp on the number. */
  disconnectSender(
    phoneNumber: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"whatsapp_senders_disconnect">> {
    return this.httpDelete(
      pathOf(`${WHATSAPP}/senders/{phone_number}`, phoneNumber),
      undefined,
      options,
    );
  }

  /** `GET /v1/sms/whatsapp/templates`: the message templates of `agent_number`'s WhatsApp Business Account. */
  listTemplates(
    params: QueryParams<"whatsapp_templates_list">,
    options?: RequestOptions,
  ): Promise<JsonResult<"whatsapp_templates_list">> {
    return this.httpGet(`${WHATSAPP}/templates`, params, options);
  }

  /** `GET /v1/sms/whatsapp/recipient`: a user's consent, and until when free-form text may be sent. */
  getRecipient(
    params: QueryParams<"whatsapp_recipient_get">,
    options?: RequestOptions,
  ): Promise<JsonResult<"whatsapp_recipient_get">> {
    return this.httpGet(`${WHATSAPP}/recipient`, params, options);
  }

  /** `PUT /v1/sms/whatsapp/consent`: record a user's WhatsApp opt-in or opt-out. */
  updateConsent(
    body: JsonBody<"whatsapp_consent_update">,
    options?: RequestOptions,
  ): Promise<JsonResult<"whatsapp_consent_update">> {
    return this.httpPut(`${WHATSAPP}/consent`, body, options);
  }

  /** `POST /v1/sms/whatsapp/send`: send an approved `template`, or `text` within 24 hours of the user's last message. */
  send(
    body: JsonBody<"whatsapp_send">,
    options?: RequestOptions,
  ): Promise<JsonResult<"whatsapp_send">> {
    return this.httpPost(`${WHATSAPP}/send`, body, options);
  }
}

export class SmsResource extends APIResource {
  readonly conversations = new SmsConversationsResource(this.transport);
  readonly brands = new SmsBrandsResource(this.transport);
  readonly campaigns = new SmsCampaignsResource(this.transport);
  readonly tollfreeVerifications = new SmsTollfreeVerificationsResource(this.transport);
  readonly whatsapp = new SmsWhatsAppResource(this.transport);

  /** `POST /v1/sms/send`: send a message from one of the org's numbers. */
  send(body: JsonBody<"sms_send">, options?: RequestOptions): Promise<JsonResult<"sms_send">> {
    return this.httpPost("/v1/sms/send", body, options);
  }

  /** `POST /v1/sms/webhook/update`: set the inbound SMS webhook of a number. */
  webhookUpdate(
    body: JsonBody<"sms_webhook_update">,
    options?: RequestOptions,
  ): Promise<JsonResult<"sms_webhook_update">> {
    return this.httpPost("/v1/sms/webhook/update", body, options);
  }
}
