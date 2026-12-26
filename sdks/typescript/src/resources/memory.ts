/**
 * `client.memory` and `client.contacts` (tag Memory): per-contact memories shared by calls, SMS, and widget threads —
 * facts, open items, summaries, and their change history — and the contacts they belong to (specs/20).
 */
import { defineOperations } from "../core/operations.js";
import type { PagePromise } from "../core/pagination.js";
import type { RequestOptions } from "../core/request.js";
import type { components } from "../schema.js";
import { APIResource, pathOf } from "./base.js";
import type { JsonBody, JsonResult, PageItem, QueryParams } from "./types.js";

export type MemoryView = components["schemas"]["MemoryView"];
export type ContactView = components["schemas"]["ContactView"];
export type ErasureStarted = components["schemas"]["ErasureStarted"];
export type ErasureView = components["schemas"]["ErasureView"];

export const MEMORY_OPERATIONS = defineOperations({
  memory_list: "memory.list",
  memory_create: "memory.create",
  memory_delete: "memory.delete",
  memory_get: "memory.get",
  memory_add_call: "memory.addCall",
  memory_changes: "memory.changes",
  memory_context: "memory.context",
  memory_disable: "memory.disable",
  memory_enable: "memory.enable",
  memory_facts: "memory.facts",
  memory_messages: "memory.messages",
  memory_open_items: "memory.openItems",
  memory_reset: "memory.reset",
  memory_summary: "memory.summary",
  contacts_list: "contacts.list",
  contacts_create: "contacts.create",
  contacts_delete: "contacts.delete",
  contacts_erase: "contacts.erase",
  contacts_erase_get: "contacts.getErasure",
  contacts_get: "contacts.get",
  contacts_update: "contacts.update",
});

const MEMORY = "/v1/memory/{memory_id}";
const CONTACT = "/v1/contacts/{contact_id}";

export class MemoryResource extends APIResource {
  /** `GET /v1/memory`: every memory, page after page (`persona_id`, contact identifiers). */
  list(params: QueryParams<"memory_list"> = {}, options?: RequestOptions): PagePromise<MemoryView> {
    return this.httpPage("/v1/memory", params, options);
  }

  /** `POST /v1/memory`: create (or return) the memory of a contact. */
  create(body: JsonBody<"memory_create">, options?: RequestOptions): Promise<MemoryView> {
    return this.httpPost("/v1/memory", body, options);
  }

  /** `DELETE /v1/memory/{memory_id}`: delete a memory and its history. */
  delete(memoryId: string, options?: RequestOptions): Promise<JsonResult<"memory_delete">> {
    return this.httpDelete(pathOf(MEMORY, memoryId), undefined, options);
  }

  /** `GET /v1/memory/{memory_id}`: one memory. */
  get(memoryId: string, options?: RequestOptions): Promise<MemoryView> {
    return this.httpGet(pathOf(MEMORY, memoryId), undefined, options);
  }

  /** `POST /v1/memory/{memory_id}/add-call`: fold a finished call into the memory. */
  addCall(
    memoryId: string,
    body: JsonBody<"memory_add_call">,
    options?: RequestOptions,
  ): Promise<MemoryView> {
    return this.httpPost(pathOf(`${MEMORY}/add-call`, memoryId), body, options);
  }

  /** `GET /v1/memory/{memory_id}/changes`: every change, page after page (`call_id` filter). */
  changes(
    memoryId: string,
    params: QueryParams<"memory_changes"> = {},
    options?: RequestOptions,
  ): PagePromise<PageItem<"memory_changes">> {
    return this.httpPage(pathOf(`${MEMORY}/changes`, memoryId), params, options);
  }

  /** `GET /v1/memory/{memory_id}/context`: the context block injected into the agent's prompt. */
  context(memoryId: string, options?: RequestOptions): Promise<JsonResult<"memory_context">> {
    return this.httpGet(pathOf(`${MEMORY}/context`, memoryId), undefined, options);
  }

  /** `POST /v1/memory/{memory_id}/disable`: stop reading and writing the memory. */
  disable(memoryId: string, options?: RequestOptions): Promise<MemoryView> {
    return this.httpPost(pathOf(`${MEMORY}/disable`, memoryId), undefined, options);
  }

  /** `POST /v1/memory/{memory_id}/enable`: resume a disabled memory. */
  enable(memoryId: string, options?: RequestOptions): Promise<MemoryView> {
    return this.httpPost(pathOf(`${MEMORY}/enable`, memoryId), undefined, options);
  }

  /** `POST /v1/memory/{memory_id}/facts`: set, change, or remove facts. */
  facts(
    memoryId: string,
    body: JsonBody<"memory_facts">,
    options?: RequestOptions,
  ): Promise<MemoryView> {
    return this.httpPost(pathOf(`${MEMORY}/facts`, memoryId), body, options);
  }

  /** `GET /v1/memory/{memory_id}/messages`: the latest messages across channels (`limit`). */
  messages(
    memoryId: string,
    params: QueryParams<"memory_messages"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"memory_messages">> {
    return this.httpGet(pathOf(`${MEMORY}/messages`, memoryId), params, options);
  }

  /** `POST /v1/memory/{memory_id}/open_items`: add or resolve open items. */
  openItems(
    memoryId: string,
    body: JsonBody<"memory_open_items">,
    options?: RequestOptions,
  ): Promise<MemoryView> {
    return this.httpPost(pathOf(`${MEMORY}/open_items`, memoryId), body, options);
  }

  /** `POST /v1/memory/{memory_id}/reset`: clear facts, open items, and summary. */
  reset(memoryId: string, options?: RequestOptions): Promise<MemoryView> {
    return this.httpPost(pathOf(`${MEMORY}/reset`, memoryId), undefined, options);
  }

  /** `POST /v1/memory/{memory_id}/summary`: replace the running summary. */
  summary(
    memoryId: string,
    body: JsonBody<"memory_summary">,
    options?: RequestOptions,
  ): Promise<MemoryView> {
    return this.httpPost(pathOf(`${MEMORY}/summary`, memoryId), body, options);
  }
}

export class ContactsResource extends APIResource {
  /** `GET /v1/contacts`: every contact, page after page (phone number, email, external id filters). */
  list(
    params: QueryParams<"contacts_list"> = {},
    options?: RequestOptions,
  ): PagePromise<ContactView> {
    return this.httpPage("/v1/contacts", params, options);
  }

  /** `POST /v1/contacts`: create a contact. */
  create(body: JsonBody<"contacts_create">, options?: RequestOptions): Promise<ContactView> {
    return this.httpPost("/v1/contacts", body, options);
  }

  /** `DELETE /v1/contacts/{contact_id}`: delete a contact. */
  delete(contactId: string, options?: RequestOptions): Promise<JsonResult<"contacts_delete">> {
    return this.httpDelete(pathOf(CONTACT, contactId), undefined, options);
  }

  /**
   * `POST /v1/contacts/erase`: erase everyone matching any given identifier (right to erasure); follow it with
   * `getErasure`.
   */
  erase(body: JsonBody<"contacts_erase">, options?: RequestOptions): Promise<ErasureStarted> {
    return this.httpPost("/v1/contacts/erase", body, options);
  }

  /** `GET /v1/contacts/erase/{erasure_id}`: an erasure's status and, once completed, its counts. */
  getErasure(erasureId: string, options?: RequestOptions): Promise<ErasureView> {
    return this.httpGet(pathOf("/v1/contacts/erase/{erasure_id}", erasureId), undefined, options);
  }

  /** `GET /v1/contacts/{contact_id}`: one contact. */
  get(contactId: string, options?: RequestOptions): Promise<ContactView> {
    return this.httpGet(pathOf(CONTACT, contactId), undefined, options);
  }

  /** `PATCH /v1/contacts/{contact_id}`: change a contact. */
  update(
    contactId: string,
    body: JsonBody<"contacts_update">,
    options?: RequestOptions,
  ): Promise<ContactView> {
    return this.httpPatch(pathOf(CONTACT, contactId), body, options);
  }
}
