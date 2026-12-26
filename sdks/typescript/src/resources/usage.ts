/** `client.usage` (tag Usage): metered usage of the org, grouped by meter or by call attributes (specs/22). */
import { defineOperations } from "../core/operations.js";
import type { RequestOptions } from "../core/request.js";
import { APIResource } from "./base.js";
import type { JsonResult, QueryParams } from "./types.js";

export const USAGE_OPERATIONS = defineOperations({
  usage_get: "usage.get",
  usage_calls_get: "usage.callsGet",
});

export class UsageResource extends APIResource {
  /** `GET /v1/usage`: usage per meter over the window (`group_by`, `meter`, `from`, `to`). */
  get(
    params: QueryParams<"usage_get">,
    options?: RequestOptions,
  ): Promise<JsonResult<"usage_get">> {
    return this.httpGet("/v1/usage", params, options);
  }

  /** `GET /v1/usage/calls`: call minutes and cost grouped by `group_by`. */
  callsGet(
    params: QueryParams<"usage_calls_get">,
    options?: RequestOptions,
  ): Promise<JsonResult<"usage_calls_get">> {
    return this.httpGet("/v1/usage/calls", params, options);
  }
}
