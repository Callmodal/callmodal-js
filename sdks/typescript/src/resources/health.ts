/** `client.health` (tag Health): the public liveness probe. */
import { defineOperations } from "../core/operations.js";
import type { RequestOptions } from "../core/request.js";
import type { components } from "../schema.js";
import { APIResource } from "./base.js";

export type HealthStatus = components["schemas"]["HealthStatus"];

export const HEALTH_OPERATIONS = defineOperations({ health_get: "health.get" });

export class HealthResource extends APIResource {
  /** `GET /v1/health`: public liveness of the API (never reveals dependency state). */
  get(options?: RequestOptions): Promise<HealthStatus> {
    return this.call<HealthStatus>({ method: "GET", path: "/v1/health" }, options);
  }
}
