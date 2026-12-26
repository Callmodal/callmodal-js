/** `client.personas` (tag Personas): reusable agent personas with versions (specs/07). */
import { defineOperations } from "../core/operations.js";
import type { PagePromise } from "../core/pagination.js";
import type { RequestOptions } from "../core/request.js";
import type { components } from "../schema.js";
import { APIResource, pathOf } from "./base.js";
import type { JsonBody, JsonResult, QueryParams } from "./types.js";

export type PersonaView = components["schemas"]["PersonaView"];

export const PERSONAS_OPERATIONS = defineOperations({
  personas_list: "personas.list",
  personas_create: "personas.create",
  personas_legacy_create: "personas.legacyCreate",
  personas_delete: "personas.delete",
  personas_get: "personas.get",
  personas_update: "personas.update",
  personas_publish: "personas.publish",
  personas_revert: "personas.revert",
  personas_versions: "personas.versions",
});

const PERSONA = "/v1/personas/{persona_id}";

export class PersonasResource extends APIResource {
  /** `GET /v1/personas`: every persona, page after page (`search`, `limit`). */
  list(
    params: QueryParams<"personas_list"> = {},
    options?: RequestOptions,
  ): PagePromise<PersonaView> {
    return this.httpPage("/v1/personas", params, options);
  }

  /** `POST /v1/personas`: create a persona. */
  create(
    body: JsonBody<"personas_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"personas_create">> {
    return this.httpPost("/v1/personas", body, options);
  }

  /** `POST /v1/personas/legacy`: create a persona from the compat body. */
  legacyCreate(
    body: JsonBody<"personas_legacy_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"personas_legacy_create">> {
    return this.httpPost("/v1/personas/legacy", body, options);
  }

  /** `DELETE /v1/personas/{persona_id}`: delete a persona (`force` detaches references). */
  delete(
    personaId: string,
    params: QueryParams<"personas_delete"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"personas_delete">> {
    return this.httpDelete(pathOf(PERSONA, personaId), params, options);
  }

  /** `GET /v1/personas/{persona_id}`: a persona (draft, or the given `version`). */
  get(
    personaId: string,
    params: QueryParams<"personas_get"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"personas_get">> {
    return this.httpGet(pathOf(PERSONA, personaId), params, options);
  }

  /** `PATCH /v1/personas/{persona_id}`: edit the draft. */
  update(
    personaId: string,
    body: JsonBody<"personas_update">,
    options?: RequestOptions,
  ): Promise<JsonResult<"personas_update">> {
    return this.httpPatch(pathOf(PERSONA, personaId), body, options);
  }

  /** `POST /v1/personas/{persona_id}/publish`: publish the draft as a version. */
  publish(
    personaId: string,
    body: JsonBody<"personas_publish">,
    options?: RequestOptions,
  ): Promise<JsonResult<"personas_publish">> {
    return this.httpPost(pathOf(`${PERSONA}/publish`, personaId), body, options);
  }

  /** `POST /v1/personas/{persona_id}/revert`: reset the draft to a version. */
  revert(
    personaId: string,
    body: JsonBody<"personas_revert">,
    options?: RequestOptions,
  ): Promise<JsonResult<"personas_revert">> {
    return this.httpPost(pathOf(`${PERSONA}/revert`, personaId), body, options);
  }

  /** `GET /v1/personas/{persona_id}/versions`: every published version. */
  versions(personaId: string, options?: RequestOptions): Promise<JsonResult<"personas_versions">> {
    return this.httpGet(pathOf(`${PERSONA}/versions`, personaId), undefined, options);
  }
}
