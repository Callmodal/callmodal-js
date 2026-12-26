/**
 * `client.apiKeys` (tag API Keys): the org's API keys — list, create, rename, revoke, roll (specs/04 §3) — and
 * agent onboarding key requests under `client.apiKeys.agentOnboarding` (approved by a human by email).
 */
import { defineOperations } from "../core/operations.js";
import type { RequestOptions, RequestSpec } from "../core/request.js";
import type { components } from "../schema.js";
import { APIResource, pathOf } from "./base.js";
import type { JsonBody, JsonResult } from "./types.js";

export type ApiKeyView = components["schemas"]["ApiKeyView"];
export type ApiKeyCreated = components["schemas"]["ApiKeyCreated"];

/** Options of `agentOnboarding.get`: the request options plus the poll secret. */
export interface AgentKeyPollOptions extends RequestOptions {
  /** The `poll_secret` of the `create` answer (header `X-Poll-Secret`); without it the API answers 401. */
  pollSecret?: string | undefined;
}

export const API_KEYS_OPERATIONS = defineOperations({
  api_keys_list: "apiKeys.list",
  api_keys_create: "apiKeys.create",
  api_keys_update: "apiKeys.update",
  api_keys_revoke: "apiKeys.revoke",
  api_keys_roll: "apiKeys.roll",
  agent_onboarding_keys_create: "apiKeys.agentOnboarding.create",
  agent_onboarding_keys_get: "apiKeys.agentOnboarding.get",
});

const KEY = "/v1/api_keys/{key_id}";

/** `client.apiKeys.agentOnboarding`: key requests an agent files and a human approves by email. */
export class ApiKeyAgentOnboardingResource extends APIResource {
  /** `POST /v1/agent-onboarding/keys`: request a key; poll `get` with the returned id and `poll_secret`. */
  create(
    body: JsonBody<"agent_onboarding_keys_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"agent_onboarding_keys_create">> {
    return this.httpPost("/v1/agent-onboarding/keys", body, options);
  }

  /**
   * `GET /v1/agent-onboarding/keys/{request_id}`: the request's state; the first poll after approval also carries
   * the plaintext `key`. Pass the `poll_secret` of the `create` answer as `options.pollSecret`.
   */
  get(
    requestId: string,
    options: AgentKeyPollOptions = {},
  ): Promise<JsonResult<"agent_onboarding_keys_get">> {
    const { pollSecret, ...requestOptions } = options;
    const spec: RequestSpec = {
      method: "GET",
      path: pathOf("/v1/agent-onboarding/keys/{request_id}", requestId),
    };
    if (pollSecret !== undefined) {
      spec.headers = { "X-Poll-Secret": pollSecret };
    }
    return this.call(spec, requestOptions);
  }
}

export class ApiKeysResource extends APIResource {
  readonly agentOnboarding = new ApiKeyAgentOnboardingResource(this.transport);

  /** `GET /v1/api_keys`: every key of the org (never the plaintext). */
  list(options?: RequestOptions): Promise<ApiKeyView[]> {
    return this.httpGet("/v1/api_keys", undefined, options);
  }

  /** `POST /v1/api_keys`: create a key; the plaintext is only in this answer. */
  create(body: JsonBody<"api_keys_create">, options?: RequestOptions): Promise<ApiKeyCreated> {
    return this.httpPost("/v1/api_keys", body, options);
  }

  /** `PATCH /v1/api_keys/{key_id}`: rename a key or change its scopes. */
  update(
    keyId: string,
    body: JsonBody<"api_keys_update">,
    options?: RequestOptions,
  ): Promise<ApiKeyView> {
    return this.httpPatch(pathOf(KEY, keyId), body, options);
  }

  /** `POST /v1/api_keys/{key_id}/revoke`: revoke a key at once (revoking again keeps the first `revoked_at`). */
  revoke(keyId: string, options?: RequestOptions): Promise<ApiKeyView> {
    return this.httpPost(pathOf(`${KEY}/revoke`, keyId), undefined, options);
  }

  /**
   * `POST /v1/api_keys/{key_id}/roll`: a new key with the same name, scopes, and environment (plaintext only in
   * this answer); the old one expires after `expire_old_in_hours`.
   */
  roll(
    keyId: string,
    body: JsonBody<"api_keys_roll"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"api_keys_roll">> {
    return this.httpPost(pathOf(`${KEY}/roll`, keyId), body, options);
  }
}
