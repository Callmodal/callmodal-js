/**
 * `client.analytics` (tag Analytics): the dashboard reports over the org's calls — volume, latency, cost, outcomes,
 * evals, and pathway funnels (specs/24). Every report takes a `from`/`to` window plus its own filters.
 */
import { defineOperations } from "../core/operations.js";
import type { RequestOptions } from "../core/request.js";
import type { components } from "../schema.js";
import { APIResource } from "./base.js";
import type { JsonResult, QueryParams } from "./types.js";

export type AnalyticsOverview = components["schemas"]["OverviewView"];

export const ANALYTICS_OPERATIONS = defineOperations({
  analytics_answered_by: "analytics.answeredBy",
  analytics_cost: "analytics.cost",
  analytics_dispositions: "analytics.dispositions",
  analytics_end_reasons: "analytics.endReasons",
  analytics_evals: "analytics.evals",
  analytics_interruptions: "analytics.interruptions",
  analytics_latency: "analytics.latency",
  analytics_overview: "analytics.overview",
  analytics_pathway_funnel: "analytics.pathwayFunnel",
  analytics_usage: "analytics.usage",
  analytics_volume: "analytics.volume",
});

type AnalyticsOp = keyof typeof ANALYTICS_OPERATIONS;
type Report<K extends AnalyticsOp> = Promise<JsonResult<K>>;
type Filters<K extends AnalyticsOp> = QueryParams<K>;

const REPORT = "/v1/analytics/";

export class AnalyticsResource extends APIResource {
  /** `GET /v1/analytics/{name}`: one report. */
  private report<T>(name: string, params: object, options?: RequestOptions): Promise<T> {
    return this.httpGet<T>(`${REPORT}${name}`, params, options);
  }

  /** `GET /v1/analytics/answered_by`: answered calls split by who picked up (human, machine, ...). */
  answeredBy(
    params: Filters<"analytics_answered_by">,
    options?: RequestOptions,
  ): Report<"analytics_answered_by"> {
    return this.report("answered_by", params, options);
  }

  /** `GET /v1/analytics/cost`: spend per interval (optionally including sub-accounts). */
  cost(params: Filters<"analytics_cost">, options?: RequestOptions): Report<"analytics_cost"> {
    return this.report("cost", params, options);
  }

  /** `GET /v1/analytics/dispositions`: calls per disposition tag. */
  dispositions(
    params: Filters<"analytics_dispositions">,
    options?: RequestOptions,
  ): Report<"analytics_dispositions"> {
    return this.report("dispositions", params, options);
  }

  /** `GET /v1/analytics/end_reasons`: calls per end reason. */
  endReasons(
    params: Filters<"analytics_end_reasons">,
    options?: RequestOptions,
  ): Report<"analytics_end_reasons"> {
    return this.report("end_reasons", params, options);
  }

  /** `GET /v1/analytics/evals`: eval pass rates per setup. */
  evals(params: Filters<"analytics_evals">, options?: RequestOptions): Report<"analytics_evals"> {
    return this.report("evals", params, options);
  }

  /** `GET /v1/analytics/interruptions`: barge-ins per interval. */
  interruptions(
    params: Filters<"analytics_interruptions">,
    options?: RequestOptions,
  ): Report<"analytics_interruptions"> {
    return this.report("interruptions", params, options);
  }

  /** `GET /v1/analytics/latency`: voice-to-voice latency percentiles per interval. */
  latency(
    params: Filters<"analytics_latency">,
    options?: RequestOptions,
  ): Report<"analytics_latency"> {
    return this.report("latency", params, options);
  }

  /** `GET /v1/analytics/overview`: the headline numbers of the window. */
  overview(
    params: Filters<"analytics_overview">,
    options?: RequestOptions,
  ): Report<"analytics_overview"> {
    return this.report("overview", params, options);
  }

  /** `GET /v1/analytics/pathway_funnel`: how calls flowed through a pathway's nodes. */
  pathwayFunnel(
    params: Filters<"analytics_pathway_funnel">,
    options?: RequestOptions,
  ): Report<"analytics_pathway_funnel"> {
    return this.report("pathway_funnel", params, options);
  }

  /** `GET /v1/analytics/usage`: metered usage of the window (optionally including sub-accounts). */
  usage(params: Filters<"analytics_usage">, options?: RequestOptions): Report<"analytics_usage"> {
    return this.report("usage", params, options);
  }

  /** `GET /v1/analytics/volume`: calls per interval. */
  volume(
    params: Filters<"analytics_volume">,
    options?: RequestOptions,
  ): Report<"analytics_volume"> {
    return this.report("volume", params, options);
  }
}
