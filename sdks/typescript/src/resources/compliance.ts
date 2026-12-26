/**
 * `client.compliance` (tag Compliance): the org's do-not-call list under `client.compliance.dnc` — entries, checks,
 * CSV import and export (specs/23).
 */
import { textFormData, toFormFile, type FileInput } from "../core/files.js";
import { defineOperations } from "../core/operations.js";
import type { PagePromise } from "../core/pagination.js";
import type { RequestOptions } from "../core/request.js";
import type { components } from "../schema.js";
import { APIResource, pathOf } from "./base.js";
import type { JsonBody, JsonResult, QueryParams } from "./types.js";

export type DncEntryView = components["schemas"]["DncEntryView"];

export const COMPLIANCE_OPERATIONS = defineOperations({
  dnc_list: "compliance.dnc.list",
  dnc_create: "compliance.dnc.create",
  dnc_check: "compliance.dnc.check",
  dnc_delete: "compliance.dnc.delete",
  dnc_export: "compliance.dnc.export",
  dnc_import: "compliance.dnc.import",
  dnc_import_get: "compliance.dnc.importGet",
});

const DNC_CSV_NAME = "dnc.csv";

/** `client.compliance.dnc`: numbers the org must never call. */
export class DncResource extends APIResource {
  /** `GET /v1/dnc`: entries (by `phone` or `source`), page after page. */
  list(params: QueryParams<"dnc_list"> = {}, options?: RequestOptions): PagePromise<DncEntryView> {
    return this.httpPage("/v1/dnc", params, options);
  }

  /** `POST /v1/dnc`: add a number (optionally with a reason and an expiry). */
  create(body: JsonBody<"dnc_create">, options?: RequestOptions): Promise<DncEntryView> {
    return this.httpPost("/v1/dnc", body, options);
  }

  /** `POST /v1/dnc/check`: whether numbers are blocked, and by which list. */
  check(body: JsonBody<"dnc_check">, options?: RequestOptions): Promise<JsonResult<"dnc_check">> {
    return this.httpPost("/v1/dnc/check", body, options);
  }

  /** `DELETE /v1/dnc/{phone_number}`: remove a number (E.164, percent-encoded in the path). */
  delete(phoneNumber: string, options?: RequestOptions): Promise<JsonResult<"dnc_delete">> {
    return this.httpDelete(pathOf("/v1/dnc/{phone_number}", phoneNumber), undefined, options);
  }

  /** `GET /v1/dnc/export`: the whole list as CSV text. */
  export(options?: RequestOptions): Promise<string> {
    return this.call<string>({ method: "GET", path: "/v1/dnc/export", accept: "text" }, options);
  }

  /**
   * `POST /v1/dnc/import`: import a CSV (header `phone_number`, optional `reason` and `expires_at`; at most 100 MiB
   * and 1 000 000 rows) in the background; poll `importGet`. Raw content is sent as `dnc.csv` (`text/csv`).
   */
  import(file: FileInput, options?: RequestOptions): Promise<JsonResult<"dnc_import">> {
    const form = textFormData("file", [toFormFile(file, DNC_CSV_NAME)]);
    return this.httpForm("/v1/dnc/import", form, options);
  }

  /** `GET /v1/dnc/imports/{import_id}`: an import's progress and row errors. */
  importGet(importId: string, options?: RequestOptions): Promise<JsonResult<"dnc_import_get">> {
    return this.httpGet(pathOf("/v1/dnc/imports/{import_id}", importId), undefined, options);
  }
}

/** `client.compliance`: groups the compliance resources (no methods of its own). */
export class ComplianceResource extends APIResource {
  readonly dnc = new DncResource(this.transport);
}
