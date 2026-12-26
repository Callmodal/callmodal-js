/** `client.tools` (tag Tools): custom HTTP tools agents can call mid-conversation (specs/10). */
import { defineOperations } from "../core/operations.js";
import type { RequestOptions } from "../core/request.js";
import { APIResource, pathOf } from "./base.js";
import type { JsonBody, JsonResult, QueryParams } from "./types.js";

export const TOOLS_OPERATIONS = defineOperations({
  tools_list: "tools.list",
  tools_create: "tools.create",
  tools_delete: "tools.delete",
  tools_get: "tools.get",
  tools_update: "tools.update",
  tools_test: "tools.test",
});

const TOOL = "/v1/tools/{tool_id}";

export class ToolsResource extends APIResource {
  /** `GET /v1/tools`: one page of tools (`search`, `limit`, `cursor`). */
  list(
    params: QueryParams<"tools_list"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"tools_list">> {
    return this.httpGet("/v1/tools", params, options);
  }

  /** `POST /v1/tools`: create a tool. */
  create(
    body: JsonBody<"tools_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"tools_create">> {
    return this.httpPost("/v1/tools", body, options);
  }

  /** `DELETE /v1/tools/{tool_id}`: delete a tool (`force` detaches references). */
  delete(
    toolId: string,
    params: QueryParams<"tools_delete"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"tools_delete">> {
    return this.httpDelete(pathOf(TOOL, toolId), params, options);
  }

  /** `GET /v1/tools/{tool_id}`: one tool. */
  get(toolId: string, options?: RequestOptions): Promise<JsonResult<"tools_get">> {
    return this.httpGet(pathOf(TOOL, toolId), undefined, options);
  }

  /** `POST /v1/tools/{tool_id}`: update a tool. */
  update(
    toolId: string,
    body: JsonBody<"tools_update">,
    options?: RequestOptions,
  ): Promise<JsonResult<"tools_update">> {
    return this.httpPost(pathOf(TOOL, toolId), body, options);
  }

  /** `POST /v1/tools/{tool_id}/test`: call the tool once with sample input. */
  test(
    toolId: string,
    body: JsonBody<"tools_test">,
    options?: RequestOptions,
  ): Promise<JsonResult<"tools_test">> {
    return this.httpPost(pathOf(`${TOOL}/test`, toolId), body, options);
  }
}
