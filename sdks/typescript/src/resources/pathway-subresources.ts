/**
 * Sub-namespaces of `client.pathways` (tag Pathways): `folders`, `versions`, `tests`, `simulations`, `templates` and `builder`
 * (specs/08, specs/09).
 */
import type { RequestOptions } from "../core/request.js";
import { APIResource, pathOf } from "./base.js";
import type { JsonBody, JsonResult, QueryParams } from "./types.js";

const FOLDER = "/v1/pathway/folders/{folder_id}";
const TESTS = "/v1/pathway/{pathway_id}/tests";
const TEST = "/v1/pathway/{pathway_id}/tests/{test_id}";

/** `client.pathways.folders`: the folder tree pathways are filed in. */
export class PathwayFoldersResource extends APIResource {
  /** `GET /v1/pathway/folders`: every folder of the org. */
  list(options?: RequestOptions): Promise<JsonResult<"pathways_folders_list">> {
    return this.httpGet("/v1/pathway/folders", undefined, options);
  }

  /** `POST /v1/pathway/folders`: create a folder. */
  create(
    body: JsonBody<"pathways_folders_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_folders_create">> {
    return this.httpPost("/v1/pathway/folders", body, options);
  }

  /** `DELETE /v1/pathway/folders/{folder_id}`: delete a folder. */
  delete(
    folderId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_folders_delete">> {
    return this.httpDelete(pathOf(FOLDER, folderId), undefined, options);
  }

  /** `GET /v1/pathway/folders/{folder_id}`: a folder with its pathways. */
  get(folderId: string, options?: RequestOptions): Promise<JsonResult<"pathways_folders_get">> {
    return this.httpGet(pathOf(FOLDER, folderId), undefined, options);
  }

  /** `PATCH /v1/pathway/folders/{folder_id}`: rename or re-parent a folder. */
  update(
    folderId: string,
    body: JsonBody<"pathways_folders_update">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_folders_update">> {
    return this.httpPatch(pathOf(FOLDER, folderId), body, options);
  }

  /** `POST /v1/pathway/folders/{folder_id}/move`: move pathways into a folder. */
  move(
    folderId: string,
    body: JsonBody<"pathways_folders_move">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_folders_move">> {
    return this.httpPost(pathOf(`${FOLDER}/move`, folderId), body, options);
  }
}

/** `client.pathways.versions`: saved pathway versions. */
export class PathwayVersionsResource extends APIResource {
  /** `POST /v1/pathway/{pathway_id}/version`: save the draft as a new version. */
  save(
    pathwayId: string,
    body?: JsonBody<"pathways_version_save">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_version_save">> {
    return this.httpPost(pathOf("/v1/pathway/{pathway_id}/version", pathwayId), body, options);
  }

  /** `GET /v1/pathway/{pathway_id}/version/{version_number}`: one saved version. */
  get(
    pathwayId: string,
    versionNumber: number,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_version_get">> {
    const path = pathOf(
      "/v1/pathway/{pathway_id}/version/{version_number}",
      pathwayId,
      versionNumber,
    );
    return this.httpGet(path, undefined, options);
  }

  /** `GET /v1/pathway/{pathway_id}/versions`: every saved version. */
  list(pathwayId: string, options?: RequestOptions): Promise<JsonResult<"pathways_versions_list">> {
    return this.httpGet(pathOf("/v1/pathway/{pathway_id}/versions", pathwayId), undefined, options);
  }
}

/** `client.pathways.tests`: regression test cases of a pathway. */
export class PathwayTestsResource extends APIResource {
  /** `GET /v1/pathway/{pathway_id}/tests`: one page of test cases. */
  list(
    pathwayId: string,
    params: QueryParams<"pathways_tests_list"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_tests_list">> {
    return this.httpGet(pathOf(TESTS, pathwayId), params, options);
  }

  /** `POST /v1/pathway/{pathway_id}/tests`: create a test case. */
  create(
    pathwayId: string,
    body: JsonBody<"pathways_tests_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_tests_create">> {
    return this.httpPost(pathOf(TESTS, pathwayId), body, options);
  }

  /** `POST /v1/pathway/{pathway_id}/tests/from_call`: build a test case from a recorded call. */
  fromCall(
    pathwayId: string,
    body: JsonBody<"pathways_tests_from_call">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_tests_from_call">> {
    return this.httpPost(pathOf(`${TESTS}/from_call`, pathwayId), body, options);
  }

  /** `POST /v1/pathway/{pathway_id}/tests/run`: run test cases against a version. */
  run(
    pathwayId: string,
    body: JsonBody<"pathways_tests_run">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_tests_run">> {
    return this.httpPost(pathOf(`${TESTS}/run`, pathwayId), body, options);
  }

  /** `DELETE /v1/pathway/{pathway_id}/tests/{test_id}`: delete a test case. */
  delete(
    pathwayId: string,
    testId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_tests_delete">> {
    return this.httpDelete(pathOf(TEST, pathwayId, testId), undefined, options);
  }

  /** `GET /v1/pathway/{pathway_id}/tests/{test_id}`: one test case. */
  get(
    pathwayId: string,
    testId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_tests_get">> {
    return this.httpGet(pathOf(TEST, pathwayId, testId), undefined, options);
  }

  /** `PATCH /v1/pathway/{pathway_id}/tests/{test_id}`: edit a test case. */
  update(
    pathwayId: string,
    testId: string,
    body: JsonBody<"pathways_tests_update">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_tests_update">> {
    return this.httpPatch(pathOf(TEST, pathwayId, testId), body, options);
  }
}

/** `client.pathways.simulations`: simulated conversations against a pathway. */
export class PathwaySimulationsResource extends APIResource {
  /** `POST /v1/pathway/{pathway_id}/simulations`: run a simulated conversation. */
  create(
    pathwayId: string,
    body: JsonBody<"pathways_simulations_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathways_simulations_create">> {
    return this.httpPost(pathOf("/v1/pathway/{pathway_id}/simulations", pathwayId), body, options);
  }
}

/** `client.pathways.templates`: ready-made pathways to install into the org. */
export class PathwayTemplatesResource extends APIResource {
  /** `GET /v1/pathway/templates`: the template catalogue, optionally one `category`. */
  list(
    params: QueryParams<"pathway_templates_list"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"pathway_templates_list">> {
    return this.httpGet("/v1/pathway/templates", params, options);
  }

  /** `GET /v1/pathway/templates/{template_id}`: one template with its graph and setup requirements. */
  get(templateId: string, options?: RequestOptions): Promise<JsonResult<"pathway_templates_get">> {
    return this.httpGet(
      pathOf("/v1/pathway/templates/{template_id}", templateId),
      undefined,
      options,
    );
  }

  /** `POST /v1/pathway/templates/{template_id}/install`: create a draft pathway from a template. */
  install(
    templateId: string,
    body: JsonBody<"pathway_templates_install">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathway_templates_install">> {
    return this.httpPost(
      pathOf("/v1/pathway/templates/{template_id}/install", templateId),
      body,
      options,
    );
  }
}

/** `client.pathways.builder`: draft pathways proposed from a plain-language description. */
export class PathwayBuilderResource extends APIResource {
  /** `POST /v1/pathway/builder/generate`: propose a complete draft pathway; nothing is saved. */
  generate(
    body: JsonBody<"pathway_builder_generate">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathway_builder_generate">> {
    return this.httpPost("/v1/pathway/builder/generate", body, options);
  }

  /** `POST /v1/pathway/builder/revise`: propose a change to the supplied draft; nothing is saved. */
  revise(
    body: JsonBody<"pathway_builder_revise">,
    options?: RequestOptions,
  ): Promise<JsonResult<"pathway_builder_revise">> {
    return this.httpPost("/v1/pathway/builder/revise", body, options);
  }
}
