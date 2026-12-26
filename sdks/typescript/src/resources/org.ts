/**
 * `client.org` (tag Org): the caller's identity and org, plus its LLM provider, members, invitations, secrets,
 * settings, SSO connection, and sub-accounts (compat `/v1/orgs`, legacy bodies) as sub-resources (specs/04).
 */
import { defineOperations } from "../core/operations.js";
import type { RequestOptions } from "../core/request.js";
import type { components } from "../schema.js";
import { APIResource, pathOf } from "./base.js";
import type { JsonBody, JsonResult } from "./types.js";

export type MeView = components["schemas"]["MeView"];
export type OrgView = components["schemas"]["OrgView"];
export type MemberView = components["schemas"]["MemberView"];
export type InvitationView = components["schemas"]["InvitationView"];
export type OrgSecretView = components["schemas"]["OrgSecretView"];
export type OrgSettings = components["schemas"]["OrgSettings"];

export const ORG_OPERATIONS = defineOperations({
  me_get: "org.me",
  org_get: "org.get",
  org_update: "org.update",
  org_transfer_ownership: "org.transferOwnership",
  org_llm_provider_get: "org.llmProvider.get",
  org_llm_provider_put: "org.llmProvider.put",
  org_llm_provider_delete: "org.llmProvider.delete",
  org_members_list: "org.members.list",
  org_members_update: "org.members.update",
  org_members_remove: "org.members.remove",
  org_invitations_list: "org.invitations.list",
  org_invitations_create: "org.invitations.create",
  org_invitations_revoke: "org.invitations.revoke",
  org_secrets_list: "org.secrets.list",
  org_secrets_get: "org.secrets.get",
  org_secrets_put: "org.secrets.put",
  org_secrets_delete: "org.secrets.delete",
  org_settings_get: "org.settings.get",
  org_settings_update: "org.settings.update",
  org_sso_get: "org.sso.get",
  org_sso_put: "org.sso.put",
  org_sso_delete: "org.sso.delete",
  orgs_list: "org.subAccounts.list",
  orgs_create: "org.subAccounts.create",
  orgs_get: "org.subAccounts.get",
  orgs_suspend: "org.subAccounts.suspend",
  orgs_reactivate: "org.subAccounts.reactivate",
  integrations_list: "org.integrations.list",
  integrations_start: "org.integrations.start",
  integrations_callback: "org.integrations.callback",
  integrations_connect_api_key: "org.integrations.connectApiKey",
  integrations_connection_get: "org.integrations.getConnection",
  integrations_disconnect: "org.integrations.disconnect",
  integrations_tool_create: "org.integrations.createTool",
});

const LLM_PROVIDER = "/v1/org/llm-provider";
const MEMBER = "/v1/org/members/{user_id}";
const INVITATIONS = "/v1/org/members/invitations";
const INTEGRATIONS = "/v1/org/integrations";
const CONNECTION = "/v1/org/integrations/connections/{connection_id}";
const SECRET = "/v1/org/secrets/{name}";
const SSO = "/v1/org/sso";
const SUB_ACCOUNT = "/v1/orgs/{org_id}";

/** `client.org.llmProvider`: the org's own OpenAI-compatible LLM provider (plan feature `custom_llm`). */
export class OrgLlmProviderResource extends APIResource {
  /** `GET /v1/org/llm-provider`: the configured provider (never the key). */
  get(options?: RequestOptions): Promise<JsonResult<"org_llm_provider_get">> {
    return this.httpGet(LLM_PROVIDER, undefined, options);
  }

  /** `PUT /v1/org/llm-provider`: set the provider after a probe request succeeds. */
  put(
    body: JsonBody<"org_llm_provider_put">,
    options?: RequestOptions,
  ): Promise<JsonResult<"org_llm_provider_put">> {
    return this.httpPut(LLM_PROVIDER, body, options);
  }

  /** `DELETE /v1/org/llm-provider`: go back to the platform's models. */
  delete(options?: RequestOptions): Promise<JsonResult<"org_llm_provider_delete">> {
    return this.httpDelete(LLM_PROVIDER, undefined, options);
  }
}

/** `client.org.members`: the org's users and their roles. */
export class OrgMembersResource extends APIResource {
  /** `GET /v1/org/members`: every member. */
  list(options?: RequestOptions): Promise<MemberView[]> {
    return this.httpGet("/v1/org/members", undefined, options);
  }

  /** `PATCH /v1/org/members/{user_id}`: change a member's role. */
  update(
    userId: string,
    body: JsonBody<"org_members_update">,
    options?: RequestOptions,
  ): Promise<MemberView> {
    return this.httpPatch(pathOf(MEMBER, userId), body, options);
  }

  /** `DELETE /v1/org/members/{user_id}`: remove a member (their sessions end). */
  remove(userId: string, options?: RequestOptions): Promise<JsonResult<"org_members_remove">> {
    return this.httpDelete(pathOf(MEMBER, userId), undefined, options);
  }
}

/** `client.org.integrations`: connections to other services, such as Slack. Tokens are never returned. */
export class OrgIntegrationsResource extends APIResource {
  /** `GET /v1/org/integrations`: every provider, whether it is configured, and the org's connections. */
  list(options?: RequestOptions): Promise<JsonResult<"integrations_list">> {
    return this.httpGet(INTEGRATIONS, undefined, options);
  }

  /** `POST /v1/org/integrations/start`: begin an OAuth connection; returns the provider's authorize URL. */
  start(
    body: JsonBody<"integrations_start">,
    options?: RequestOptions,
  ): Promise<JsonResult<"integrations_start">> {
    return this.httpPost(`${INTEGRATIONS}/start`, body, options);
  }

  /** `POST /v1/org/integrations/callback`: finish an OAuth connection with the provider's `code` and `state`. */
  callback(
    body: JsonBody<"integrations_callback">,
    options?: RequestOptions,
  ): Promise<JsonResult<"integrations_callback">> {
    return this.httpPost(`${INTEGRATIONS}/callback`, body, options);
  }

  /** `POST /v1/org/integrations/api-key`: connect a provider that signs in with an API key. */
  connectApiKey(
    body: JsonBody<"integrations_connect_api_key">,
    options?: RequestOptions,
  ): Promise<JsonResult<"integrations_connect_api_key">> {
    return this.httpPost(`${INTEGRATIONS}/api-key`, body, options);
  }

  /** `GET /v1/org/integrations/connections/{connection_id}`: one connection, its scopes and status. */
  getConnection(
    connectionId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"integrations_connection_get">> {
    return this.httpGet(pathOf(CONNECTION, connectionId), undefined, options);
  }

  /** `DELETE /v1/org/integrations/connections/{connection_id}`: revoke where possible, then delete the tokens. */
  disconnect(
    connectionId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"integrations_disconnect">> {
    return this.httpDelete(pathOf(CONNECTION, connectionId), undefined, options);
  }

  /** `POST /v1/org/integrations/connections/{connection_id}/tools`: create a tool that runs a provider action. */
  createTool(
    connectionId: string,
    body: JsonBody<"integrations_tool_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"integrations_tool_create">> {
    return this.httpPost(pathOf(`${CONNECTION}/tools`, connectionId), body, options);
  }
}

/** `client.org.invitations`: pending invitations to join the org. */
export class OrgInvitationsResource extends APIResource {
  /** `GET /v1/org/members/invitations`: pending invitations. */
  list(options?: RequestOptions): Promise<InvitationView[]> {
    return this.httpGet(INVITATIONS, undefined, options);
  }

  /** `POST /v1/org/members/invitations`: invite someone by email with a role. */
  create(
    body: JsonBody<"org_invitations_create">,
    options?: RequestOptions,
  ): Promise<InvitationView> {
    return this.httpPost(INVITATIONS, body, options);
  }

  /** `DELETE /v1/org/members/invitations/{invitation_id}`: withdraw an invitation. */
  revoke(
    invitationId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"org_invitations_revoke">> {
    return this.httpDelete(
      pathOf(`${INVITATIONS}/{invitation_id}`, invitationId),
      undefined,
      options,
    );
  }
}

/** `client.org.secrets`: named secrets tools reference as `{{secrets.NAME}}`. */
export class OrgSecretsResource extends APIResource {
  /** `GET /v1/org/secrets`: every secret's name and metadata (never the value). */
  list(options?: RequestOptions): Promise<OrgSecretView[]> {
    return this.httpGet("/v1/org/secrets", undefined, options);
  }

  /** `GET /v1/org/secrets/{name}`: one secret's metadata. */
  get(name: string, options?: RequestOptions): Promise<OrgSecretView> {
    return this.httpGet(pathOf(SECRET, name), undefined, options);
  }

  /** `PUT /v1/org/secrets/{name}`: create or replace a secret. */
  put(
    name: string,
    body: JsonBody<"org_secrets_put">,
    options?: RequestOptions,
  ): Promise<OrgSecretView> {
    return this.httpPut(pathOf(SECRET, name), body, options);
  }

  /** `DELETE /v1/org/secrets/{name}`: delete a secret. */
  delete(name: string, options?: RequestOptions): Promise<JsonResult<"org_secrets_delete">> {
    return this.httpDelete(pathOf(SECRET, name), undefined, options);
  }
}

/** `client.org.settings`: org-wide defaults (webhook format, retention, security, ...). */
export class OrgSettingsResource extends APIResource {
  /** `GET /v1/org/settings`: the settings. */
  get(options?: RequestOptions): Promise<OrgSettings> {
    return this.httpGet("/v1/org/settings", undefined, options);
  }

  /** `PATCH /v1/org/settings`: change some settings. */
  update(body: JsonBody<"org_settings_update">, options?: RequestOptions): Promise<OrgSettings> {
    return this.httpPatch("/v1/org/settings", body, options);
  }
}

/** `client.org.sso`: the org's SAML/OIDC single sign-on connection. */
export class OrgSsoResource extends APIResource {
  /** `GET /v1/org/sso`: the connection. */
  get(options?: RequestOptions): Promise<JsonResult<"org_sso_get">> {
    return this.httpGet(SSO, undefined, options);
  }

  /** `PUT /v1/org/sso`: create or replace the connection. */
  put(body: JsonBody<"org_sso_put">, options?: RequestOptions): Promise<JsonResult<"org_sso_put">> {
    return this.httpPut(SSO, body, options);
  }

  /** `DELETE /v1/org/sso`: remove the connection. */
  delete(options?: RequestOptions): Promise<JsonResult<"org_sso_delete">> {
    return this.httpDelete(SSO, undefined, options);
  }
}

/** `client.org.subAccounts`: sub-accounts of an enterprise org (compat `/v1/orgs`, legacy bodies). */
export class OrgSubAccountsResource extends APIResource {
  /** `GET /v1/orgs`: the sub-accounts (a single, unpaginated list). */
  list(options?: RequestOptions): Promise<JsonResult<"orgs_list">> {
    return this.httpGet("/v1/orgs", undefined, options);
  }

  /** `POST /v1/orgs/create`: create a sub-account. */
  create(
    body: JsonBody<"orgs_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"orgs_create">> {
    return this.httpPost("/v1/orgs/create", body, options);
  }

  /** `GET /v1/orgs/{org_id}`: one sub-account. */
  get(orgId: string, options?: RequestOptions): Promise<JsonResult<"orgs_get">> {
    return this.httpGet(pathOf(SUB_ACCOUNT, orgId), undefined, options);
  }

  /** `POST /v1/orgs/{org_id}/suspend`: suspend a sub-account (its calls stop). */
  suspend(orgId: string, options?: RequestOptions): Promise<JsonResult<"orgs_suspend">> {
    return this.httpPost(pathOf(`${SUB_ACCOUNT}/suspend`, orgId), undefined, options);
  }

  /** `POST /v1/orgs/{org_id}/reactivate`: reactivate a suspended sub-account. */
  reactivate(orgId: string, options?: RequestOptions): Promise<JsonResult<"orgs_reactivate">> {
    return this.httpPost(pathOf(`${SUB_ACCOUNT}/reactivate`, orgId), undefined, options);
  }
}

export class OrgResource extends APIResource {
  readonly llmProvider = new OrgLlmProviderResource(this.transport);
  readonly members = new OrgMembersResource(this.transport);
  readonly integrations = new OrgIntegrationsResource(this.transport);
  readonly invitations = new OrgInvitationsResource(this.transport);
  readonly secrets = new OrgSecretsResource(this.transport);
  readonly settings = new OrgSettingsResource(this.transport);
  readonly sso = new OrgSsoResource(this.transport);
  readonly subAccounts = new OrgSubAccountsResource(this.transport);

  /** `GET /v1/me`: the caller (user or API key), its org, role, and scopes. */
  me(options?: RequestOptions): Promise<MeView> {
    return this.httpGet("/v1/me", undefined, options);
  }

  /** `GET /v1/org`: the org. */
  get(options?: RequestOptions): Promise<OrgView> {
    return this.httpGet("/v1/org", undefined, options);
  }

  /** `PATCH /v1/org`: rename the org or change its profile. */
  update(body: JsonBody<"org_update">, options?: RequestOptions): Promise<OrgView> {
    return this.httpPatch("/v1/org", body, options);
  }

  /** `POST /v1/org/transfer-ownership`: hand the owner role to another member (needs a recent sign-in). */
  transferOwnership(
    body: JsonBody<"org_transfer_ownership">,
    options?: RequestOptions,
  ): Promise<JsonResult<"org_transfer_ownership">> {
    return this.httpPost("/v1/org/transfer-ownership", body, options);
  }
}
