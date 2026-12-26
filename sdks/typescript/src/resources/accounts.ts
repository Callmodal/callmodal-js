/** `client.accounts` (tag Accounts): the org's BYO Telnyx accounts and their encrypted key handles (specs/16 §7). */
import { defineOperations } from "../core/operations.js";
import type { RequestOptions } from "../core/request.js";
import { APIResource } from "./base.js";
import type { JsonBody, JsonResult } from "./types.js";

export const ACCOUNTS_OPERATIONS = defineOperations({
  accounts_list: "accounts.list",
  accounts_create: "accounts.create",
  accounts_delete: "accounts.delete",
});

export class AccountsResource extends APIResource {
  /** `GET /v1/accounts`: the connected accounts. */
  list(options?: RequestOptions): Promise<JsonResult<"accounts_list">> {
    return this.httpGet("/v1/accounts", undefined, options);
  }

  /** `POST /v1/accounts`: connect an account; the answer carries its `encrypted_key` once. */
  create(
    body: JsonBody<"accounts_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"accounts_create">> {
    return this.httpPost("/v1/accounts", body, options);
  }

  /** `POST /v1/accounts/delete`: disconnect an account. */
  delete(
    body: JsonBody<"accounts_delete">,
    options?: RequestOptions,
  ): Promise<JsonResult<"accounts_delete">> {
    return this.httpPost("/v1/accounts/delete", body, options);
  }
}
