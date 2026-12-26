/**
 * `client.analysis` (tags Dispositions, Citations, Evals): the post-call analysis configuration — disposition tags
 * under `client.analysis.dispositions`, citation schemas under `client.analysis.citationSchemas`, and eval setups and
 * runs under `client.analysis.evals` (specs/21).
 */
import { defineOperations } from "../core/operations.js";
import type { PagePromise } from "../core/pagination.js";
import type { RequestOptions } from "../core/request.js";
import type { components } from "../schema.js";
import { APIResource, pathOf } from "./base.js";
import type { JsonBody, JsonResult, QueryParams } from "./types.js";

export type DispositionView = components["schemas"]["DispositionView"];
export type CitationSchemaView = components["schemas"]["CitationSchemaView"];
export type EvalRunsStarted = components["schemas"]["EvalRunsStarted"];
export type EvalRunView = components["schemas"]["EvalRunView"];
export type EvalSetupView = components["schemas"]["EvalSetupView"];
export type EvalSetupDetail = components["schemas"]["EvalSetupDetail"];

export const ANALYSIS_OPERATIONS = defineOperations({
  dispositions_list: "analysis.dispositions.list",
  dispositions_create: "analysis.dispositions.create",
  dispositions_update: "analysis.dispositions.update",
  dispositions_delete: "analysis.dispositions.delete",
  citation_schemas_list: "analysis.citationSchemas.list",
  citation_schemas_create: "analysis.citationSchemas.create",
  citation_schemas_get: "analysis.citationSchemas.get",
  citation_schemas_update: "analysis.citationSchemas.update",
  citation_schemas_delete: "analysis.citationSchemas.delete",
  evals_run: "analysis.evals.run",
  evals_runs_list: "analysis.evals.runsList",
  evals_runs_get: "analysis.evals.runsGet",
  evals_setups_list: "analysis.evals.setupsList",
  evals_setups_create: "analysis.evals.setupsCreate",
  evals_setups_get: "analysis.evals.setupsGet",
  evals_setups_delete: "analysis.evals.setupsDelete",
  evals_setups_versions_create: "analysis.evals.setupsVersionsCreate",
});

const DISPOSITION = "/v1/dispositions/{tag}";
const CITATION_SCHEMA = "/v1/citation_schemas/{citation_schema_id}";
const EVAL_SETUP = "/v1/evals/setups/{eval_setup_id}";

/** `client.analysis.dispositions`: the org's disposition tags. */
export class DispositionsResource extends APIResource {
  /** `GET /v1/dispositions`: every tag. */
  list(options?: RequestOptions): Promise<DispositionView[]> {
    return this.httpGet("/v1/dispositions", undefined, options);
  }

  /** `POST /v1/dispositions`: add a tag. */
  create(
    body: JsonBody<"dispositions_create">,
    options?: RequestOptions,
  ): Promise<DispositionView> {
    return this.httpPost("/v1/dispositions", body, options);
  }

  /** `PATCH /v1/dispositions/{tag}`: change a tag's description. */
  update(
    tag: string,
    body: JsonBody<"dispositions_update">,
    options?: RequestOptions,
  ): Promise<DispositionView> {
    return this.httpPatch(pathOf(DISPOSITION, tag), body, options);
  }

  /** `DELETE /v1/dispositions/{tag}`: remove a tag. */
  delete(tag: string, options?: RequestOptions): Promise<JsonResult<"dispositions_delete">> {
    return this.httpDelete(pathOf(DISPOSITION, tag), undefined, options);
  }
}

/** `client.analysis.citationSchemas`: structured citation extraction schemas. */
export class CitationSchemasResource extends APIResource {
  /** `GET /v1/citation_schemas`: every schema, page after page. */
  list(
    params: QueryParams<"citation_schemas_list"> = {},
    options?: RequestOptions,
  ): PagePromise<CitationSchemaView> {
    return this.httpPage("/v1/citation_schemas", params, options);
  }

  /** `POST /v1/citation_schemas`: create a schema. */
  create(
    body: JsonBody<"citation_schemas_create">,
    options?: RequestOptions,
  ): Promise<CitationSchemaView> {
    return this.httpPost("/v1/citation_schemas", body, options);
  }

  /** `GET /v1/citation_schemas/{citation_schema_id}`: one schema. */
  get(citationSchemaId: string, options?: RequestOptions): Promise<CitationSchemaView> {
    return this.httpGet(pathOf(CITATION_SCHEMA, citationSchemaId), undefined, options);
  }

  /** `PATCH /v1/citation_schemas/{citation_schema_id}`: change a schema. */
  update(
    citationSchemaId: string,
    body: JsonBody<"citation_schemas_update">,
    options?: RequestOptions,
  ): Promise<CitationSchemaView> {
    return this.httpPatch(pathOf(CITATION_SCHEMA, citationSchemaId), body, options);
  }

  /** `DELETE /v1/citation_schemas/{citation_schema_id}`: delete a schema. */
  delete(
    citationSchemaId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"citation_schemas_delete">> {
    return this.httpDelete(pathOf(CITATION_SCHEMA, citationSchemaId), undefined, options);
  }
}

/** `client.analysis.evals`: eval setups (versioned rubrics) and their runs over calls. */
export class EvalsResource extends APIResource {
  /** `POST /v1/evals/run`: run eval setups over calls in the background; read each run with `runsGet`. */
  run(body: JsonBody<"evals_run">, options?: RequestOptions): Promise<EvalRunsStarted> {
    return this.httpPost("/v1/evals/run", body, options);
  }

  /** `GET /v1/evals/runs`: runs (by `call_id` or `eval_setup_id`), page after page. */
  runsList(
    params: QueryParams<"evals_runs_list"> = {},
    options?: RequestOptions,
  ): PagePromise<EvalRunView> {
    return this.httpPage("/v1/evals/runs", params, options);
  }

  /** `GET /v1/evals/runs/{eval_run_id}`: one run with its scores. */
  runsGet(evalRunId: string, options?: RequestOptions): Promise<EvalRunView> {
    return this.httpGet(pathOf("/v1/evals/runs/{eval_run_id}", evalRunId), undefined, options);
  }

  /** `GET /v1/evals/setups`: every setup, page after page. */
  setupsList(
    params: QueryParams<"evals_setups_list"> = {},
    options?: RequestOptions,
  ): PagePromise<EvalSetupView> {
    return this.httpPage("/v1/evals/setups", params, options);
  }

  /** `POST /v1/evals/setups`: create a setup with its first version. */
  setupsCreate(
    body: JsonBody<"evals_setups_create">,
    options?: RequestOptions,
  ): Promise<EvalSetupDetail> {
    return this.httpPost("/v1/evals/setups", body, options);
  }

  /** `GET /v1/evals/setups/{eval_setup_id}`: a setup with its versions. */
  setupsGet(evalSetupId: string, options?: RequestOptions): Promise<EvalSetupDetail> {
    return this.httpGet(pathOf(EVAL_SETUP, evalSetupId), undefined, options);
  }

  /** `DELETE /v1/evals/setups/{eval_setup_id}`: delete a setup (its runs stay). */
  setupsDelete(
    evalSetupId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"evals_setups_delete">> {
    return this.httpDelete(pathOf(EVAL_SETUP, evalSetupId), undefined, options);
  }

  /** `POST /v1/evals/setups/{eval_setup_id}/versions`: add a version (the new current rubric). */
  setupsVersionsCreate(
    evalSetupId: string,
    body: JsonBody<"evals_setups_versions_create">,
    options?: RequestOptions,
  ): Promise<EvalSetupDetail> {
    return this.httpPost(pathOf(`${EVAL_SETUP}/versions`, evalSetupId), body, options);
  }
}

/** `client.analysis`: groups the analysis configuration resources (no methods of its own). */
export class AnalysisResource extends APIResource {
  readonly dispositions = new DispositionsResource(this.transport);
  readonly citationSchemas = new CitationSchemasResource(this.transport);
  readonly evals = new EvalsResource(this.transport);
}
