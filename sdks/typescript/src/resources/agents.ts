/**
 * `client.agents` (tags Agents and Experiments): versioned agents, their version history, and A/B experiments
 * (`client.agents.experiments`) (specs/07).
 */
import { defineOperations } from "../core/operations.js";
import type { PagePromise } from "../core/pagination.js";
import type { RequestOptions } from "../core/request.js";
import type { Transport } from "../core/transport.js";
import type { components } from "../schema.js";
import { APIResource, pathOf } from "./base.js";
import type { JsonBody, JsonResult, PageItem, QueryParams } from "./types.js";

export type AgentView = components["schemas"]["AgentView"];
export type ExperimentView = PageItem<"experiments_list">;

export const AGENTS_OPERATIONS = defineOperations({
  agents_list: "agents.list",
  agents_create: "agents.create",
  agents_delete: "agents.delete",
  agents_get: "agents.get",
  agents_update: "agents.update",
  agents_pins: "agents.pins",
  agents_resolve: "agents.resolve",
  agents_versions: "agents.versions.list",
  agents_version_create: "agents.versions.create",
  agents_version_get: "agents.versions.get",
  experiments_list: "agents.experiments.list",
  experiments_create: "agents.experiments.create",
  experiments_get: "agents.experiments.get",
  experiments_promote: "agents.experiments.promote",
  experiments_results: "agents.experiments.results",
  experiments_start: "agents.experiments.start",
  experiments_stop: "agents.experiments.stop",
});

const AGENT = "/v1/agents/{agent_id}";
const EXPERIMENT = "/v1/experiments/{experiment_id}";

/** `client.agents.versions`: the immutable versions of an agent. */
export class AgentVersionsResource extends APIResource {
  /** `GET /v1/agents/{agent_id}/versions`: every version (optionally of one `branch`). */
  list(
    agentId: string,
    params: QueryParams<"agents_versions"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"agents_versions">> {
    return this.httpGet(pathOf(`${AGENT}/versions`, agentId), params, options);
  }

  /** `POST /v1/agents/{agent_id}/versions`: cut a new version. */
  create(
    agentId: string,
    body: JsonBody<"agents_version_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"agents_version_create">> {
    return this.httpPost(pathOf(`${AGENT}/versions`, agentId), body, options);
  }

  /** `GET /v1/agents/{agent_id}/versions/{semver}`: one version. */
  get(
    agentId: string,
    semver: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"agents_version_get">> {
    return this.httpGet(pathOf(`${AGENT}/versions/{semver}`, agentId, semver), undefined, options);
  }
}

/** `client.agents.experiments` (tag Experiments): traffic splits between agent versions. */
export class ExperimentsResource extends APIResource {
  /** `GET /v1/experiments`: every experiment, page after page (`agent_id`, `status`). */
  list(
    params: QueryParams<"experiments_list"> = {},
    options?: RequestOptions,
  ): PagePromise<ExperimentView> {
    return this.httpPage("/v1/experiments", params, options);
  }

  /** `POST /v1/experiments`: create an experiment (draft). */
  create(
    body: JsonBody<"experiments_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"experiments_create">> {
    return this.httpPost("/v1/experiments", body, options);
  }

  /** `GET /v1/experiments/{experiment_id}`: one experiment. */
  get(experimentId: string, options?: RequestOptions): Promise<JsonResult<"experiments_get">> {
    return this.httpGet(pathOf(EXPERIMENT, experimentId), undefined, options);
  }

  /** `POST /v1/experiments/{experiment_id}/promote`: make one arm the agent's production version. */
  promote(
    experimentId: string,
    body: JsonBody<"experiments_promote">,
    options?: RequestOptions,
  ): Promise<JsonResult<"experiments_promote">> {
    return this.httpPost(pathOf(`${EXPERIMENT}/promote`, experimentId), body, options);
  }

  /** `GET /v1/experiments/{experiment_id}/results`: per-arm metrics. */
  results(
    experimentId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"experiments_results">> {
    return this.httpGet(pathOf(`${EXPERIMENT}/results`, experimentId), undefined, options);
  }

  /** `POST /v1/experiments/{experiment_id}/start`: start splitting traffic. */
  start(experimentId: string, options?: RequestOptions): Promise<JsonResult<"experiments_start">> {
    return this.httpPost(pathOf(`${EXPERIMENT}/start`, experimentId), undefined, options);
  }

  /** `POST /v1/experiments/{experiment_id}/stop`: stop splitting traffic. */
  stop(experimentId: string, options?: RequestOptions): Promise<JsonResult<"experiments_stop">> {
    return this.httpPost(pathOf(`${EXPERIMENT}/stop`, experimentId), undefined, options);
  }
}

export class AgentsResource extends APIResource {
  readonly versions: AgentVersionsResource;
  readonly experiments: ExperimentsResource;

  constructor(transport: Transport) {
    super(transport);
    this.versions = new AgentVersionsResource(transport);
    this.experiments = new ExperimentsResource(transport);
  }

  /** `GET /v1/agents`: every agent, page after page (`search`, `limit`). */
  list(params: QueryParams<"agents_list"> = {}, options?: RequestOptions): PagePromise<AgentView> {
    return this.httpPage("/v1/agents", params, options);
  }

  /** `POST /v1/agents`: create an agent. */
  create(
    body: JsonBody<"agents_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"agents_create">> {
    return this.httpPost("/v1/agents", body, options);
  }

  /** `DELETE /v1/agents/{agent_id}`: delete an agent (`force` detaches references). */
  delete(
    agentId: string,
    params: QueryParams<"agents_delete"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"agents_delete">> {
    return this.httpDelete(pathOf(AGENT, agentId), params, options);
  }

  /** `GET /v1/agents/{agent_id}`: one agent. */
  get(agentId: string, options?: RequestOptions): Promise<AgentView> {
    return this.httpGet(pathOf(AGENT, agentId), undefined, options);
  }

  /** `PATCH /v1/agents/{agent_id}`: edit an agent. */
  update(
    agentId: string,
    body: JsonBody<"agents_update">,
    options?: RequestOptions,
  ): Promise<JsonResult<"agents_update">> {
    return this.httpPatch(pathOf(AGENT, agentId), body, options);
  }

  /** `PUT /v1/agents/{agent_id}/pins`: replace the environment → version pins. */
  pins(
    agentId: string,
    body: JsonBody<"agents_pins">,
    options?: RequestOptions,
  ): Promise<JsonResult<"agents_pins">> {
    return this.httpPut(pathOf(`${AGENT}/pins`, agentId), body, options);
  }

  /** `POST /v1/agents/{agent_id}/resolve`: the version a call in this context would run. */
  resolve(
    agentId: string,
    body: JsonBody<"agents_resolve">,
    options?: RequestOptions,
  ): Promise<JsonResult<"agents_resolve">> {
    return this.httpPost(pathOf(`${AGENT}/resolve`, agentId), body, options);
  }
}
