/** `client.auditLogs` (tag Audit Logs): the org's audit trail, newest first (specs/04 §9). */
import { defineOperations } from "../core/operations.js";
import type { PagePromise } from "../core/pagination.js";
import type { RequestOptions } from "../core/request.js";
import type { components } from "../schema.js";
import { APIResource } from "./base.js";
import type { QueryParams } from "./types.js";

export type AuditLogView = components["schemas"]["AuditLogView"];

export const AUDIT_LOGS_OPERATIONS = defineOperations({ audit_logs_list: "auditLogs.list" });

export class AuditLogsResource extends APIResource {
  /** `GET /v1/audit_logs`: entries matching the filters (action, actor, resource, time window), page after page. */
  list(
    params: QueryParams<"audit_logs_list"> = {},
    options?: RequestOptions,
  ): PagePromise<AuditLogView> {
    return this.httpPage("/v1/audit_logs", params, options);
  }
}
