/** `client.pathways` (tag Pathways): Conversational Pathways, their chat tester, runs, and sub-namespaces (specs/08). */
import { defineOperations } from "../core/operations.js";
import type { RequestOptions } from "../core/request.js";
import type { Transport } from "../core/transport.js";
import { APIResource, pathOf } from "./base.js";
import {
  PathwayFoldersResource,
  PathwaySimulationsResource,
  PathwayBuilderResource,
  PathwayTemplatesResource,
  PathwayTestsResource,
  PathwayVersionsResource,
} from "./pathway-subresources.js";
import type { JsonBody, JsonResult, QueryParams } from "./types.js";

export const PATHWAYS_OPERATIONS = defineOperations({
  pathways_list: "pathways.list",
  pathways_chat_create: "pathways.chatCreate",
  pathways_chat_reset: "pathways.chatReset",
  pathways_chat_send: "pathways.chatSend",
  pathways_code_test: "pathways.codeTest",
  pathways_create: "pathways.create",
  pathways_import: "pathways.import",
  pathways_delete: "pathways.delete",
  pathways_get: "pathways.get",
  pathways_update: "pathways.update",
  pathways_duplicate: "pathways.duplicate",
  pathways_export: "pathways.export",
  pathways_promote: "pathways.promote",
  pathways_publish: "pathways.publish",
  pathways_regression_get: "pathways.regressionGet",
  pathways_regression_put: "pathways.regressionPut",
  pathways_revert: "pathways.revert",
  pathways_runs_list: "pathways.runsList",
  pathways_runs_get: "pathways.runsGet",
  pathways_voice_test_token: "pathways.voiceTestToken",
  pathways_validate: "pathways.validate",
  pathways_folders_list: "pathways.folders.list",
  pathways_folders_create: "pathways.folders.create",
  pathways_folders_delete: "pathways.folders.delete",
  pathways_folders_get: "pathways.folders.get",
  pathways_folders_update: "pathways.folders.update",
  pathways_folders_move: "pathways.folders.move",
  pathways_version_save: "pathways.versions.save",
  pathways_version_get: "pathways.versions.get",
  pathways_versions_list: "pathways.versions.list",
  pathways_tests_list: "pathways.tests.list",
  pathways_tests_create: "pathways.tests.create",
  pathways_tests_from_call: "pathways.tests.fromCall",
  pathways_tests_run: "pathways.tests.run",
  pathways_tests_delete: "pathways.tests.delete",
  pathways_tests_get: "pathways.tests.get",
  pathways_tests_update: "pathways.tests.update",
  pathways_simulations_create: "pathways.simulations.create",
  pathway_templates_list: "pathways.templates.list",
  pathway_templates_get: "pathways.templates.get",
  pathway_templates_install: "pathways.templates.install",
  pathway_builder_generate: "pathways.builder.generate",
  pathway_builder_revise: "pathways.builder.revise",
});

const PATHWAY = "/v1/pathway/{pathway_id}";
const CHAT = "/v1/pathway/chat/{chat_id}";

export class PathwaysResource extends APIResource {
  readonly folders: PathwayFoldersResource;
  readonly versions: PathwayVersionsResource;
  readonly tests: PathwayTestsResource;
  readonly simulations: PathwaySimulationsResource;
  readonly templates: PathwayTemplatesResource;
  readonly builder: PathwayBuilderResource;

  constructor(transport: Transport) {
    super(transport);
    this.folders = new PathwayFoldersResource(transport);
    this.versions = new PathwayVersionsResource(transport);
    this.tests = new PathwayTestsResource(transport);
    this.simulations = new PathwaySimulationsResource(transport);
    this.templates = new PathwayTemplatesResource(transport);
    this.builder = new PathwayBuilderResource(transport);
  }

  /** `GET /v1/pathway`: one page of pathways (`folder_id`, `search`, `limit`, `cursor`). */
  list(
    params: QueryParams<"pathways_list"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_list">> {
    return this.httpGet("/v1/pathway", params, options);
  }

  /** `POST /v1/pathway/chat/create`: open a text chat session against a pathway. */
  chatCreate(
    body: JsonBody<"pathways_chat_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_chat_create">> {
    return this.httpPost("/v1/pathway/chat/create", body, options);
  }

  /** `DELETE /v1/pathway/chat/{chat_id}`: reset a chat session. */
  chatReset(chatId: string, options?: RequestOptions): Promise<JsonResult<"pathways_chat_reset">> {
    return this.httpDelete(pathOf(CHAT, chatId), undefined, options);
  }

  /** `POST /v1/pathway/chat/{chat_id}`: send a chat message and get the agent's reply. */
  chatSend(
    chatId: string,
    body: JsonBody<"pathways_chat_send">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_chat_send">> {
    return this.httpPost(pathOf(CHAT, chatId), body, options);
  }

  /** `POST /v1/pathway/code/test`: run a code node's source in the sandbox. */
  codeTest(
    body: JsonBody<"pathways_code_test">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_code_test">> {
    return this.httpPost("/v1/pathway/code/test", body, options);
  }

  /** `POST /v1/pathway/create`: create a pathway. */
  create(
    body: JsonBody<"pathways_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_create">> {
    return this.httpPost("/v1/pathway/create", body, options);
  }

  /** `POST /v1/pathway/import`: import an exported pathway document. */
  import(
    body: JsonBody<"pathways_import">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_import">> {
    return this.httpPost("/v1/pathway/import", body, options);
  }

  /** `DELETE /v1/pathway/{pathway_id}`: delete a pathway (`force` detaches references). */
  delete(
    pathwayId: string,
    params: QueryParams<"pathways_delete"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_delete">> {
    return this.httpDelete(pathOf(PATHWAY, pathwayId), params, options);
  }

  /** `GET /v1/pathway/{pathway_id}`: a pathway (draft, or the given `version`). */
  get(
    pathwayId: string,
    params: QueryParams<"pathways_get"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_get">> {
    return this.httpGet(pathOf(PATHWAY, pathwayId), params, options);
  }

  /** `POST /v1/pathway/{pathway_id}`: update the draft (name, description, nodes, edges). */
  update(
    pathwayId: string,
    body: JsonBody<"pathways_update">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_update">> {
    return this.httpPost(pathOf(PATHWAY, pathwayId), body, options);
  }

  /** `POST /v1/pathway/{pathway_id}/duplicate`: copy a pathway. */
  duplicate(
    pathwayId: string,
    body?: JsonBody<"pathways_duplicate">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_duplicate">> {
    return this.httpPost(pathOf(`${PATHWAY}/duplicate`, pathwayId), body, options);
  }

  /** `GET /v1/pathway/{pathway_id}/export`: the portable pathway document. */
  export(
    pathwayId: string,
    params: QueryParams<"pathways_export"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_export">> {
    return this.httpGet(pathOf(`${PATHWAY}/export`, pathwayId), params, options);
  }

  /** `POST /v1/pathway/{pathway_id}/promote`: promote staging to production. */
  promote(pathwayId: string, options?: RequestOptions): Promise<JsonResult<"pathways_promote">> {
    return this.httpPost(pathOf(`${PATHWAY}/promote`, pathwayId), undefined, options);
  }

  /** `POST /v1/pathway/{pathway_id}/publish`: publish a version to an environment. */
  publish(
    pathwayId: string,
    body?: JsonBody<"pathways_publish">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_publish">> {
    return this.httpPost(pathOf(`${PATHWAY}/publish`, pathwayId), body, options);
  }

  /** `GET /v1/pathway/{pathway_id}/regression`: the publish regression gate settings. */
  regressionGet(
    pathwayId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_regression_get">> {
    return this.httpGet(pathOf(`${PATHWAY}/regression`, pathwayId), undefined, options);
  }

  /** `PUT /v1/pathway/{pathway_id}/regression`: replace the regression gate settings. */
  regressionPut(
    pathwayId: string,
    body: JsonBody<"pathways_regression_put">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_regression_put">> {
    return this.httpPut(pathOf(`${PATHWAY}/regression`, pathwayId), body, options);
  }

  /** `POST /v1/pathway/{pathway_id}/revert`: reset the draft to a saved version. */
  revert(
    pathwayId: string,
    body: JsonBody<"pathways_revert">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_revert">> {
    return this.httpPost(pathOf(`${PATHWAY}/revert`, pathwayId), body, options);
  }

  /** `GET /v1/pathway/{pathway_id}/runs`: one page of test and simulation runs. */
  runsList(
    pathwayId: string,
    params: QueryParams<"pathways_runs_list"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_runs_list">> {
    return this.httpGet(pathOf(`${PATHWAY}/runs`, pathwayId), params, options);
  }

  /** `GET /v1/pathway/{pathway_id}/runs/{run_id}`: one run with its results. */
  runsGet(
    pathwayId: string,
    runId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_runs_get">> {
    return this.httpGet(pathOf(`${PATHWAY}/runs/{run_id}`, pathwayId, runId), undefined, options);
  }

  /** `POST /v1/pathway/{pathway_id}/test/voice-token`: a token for a browser voice test call. */
  voiceTestToken(
    pathwayId: string,
    body: JsonBody<"pathways_voice_test_token">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_voice_test_token">> {
    return this.httpPost(pathOf(`${PATHWAY}/test/voice-token`, pathwayId), body, options);
  }

  /** `POST /v1/pathway/{pathway_id}/validate`: validate the draft (or the given graph). */
  validate(
    pathwayId: string,
    body?: JsonBody<"pathways_validate">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_validate">> {
    return this.httpPost(pathOf(`${PATHWAY}/validate`, pathwayId), body, options);
  }
}
