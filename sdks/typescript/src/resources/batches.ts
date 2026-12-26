/** `client.batches` (tag Batches): v1 and v2 batch campaigns, CSV uploads, and their calls and logs (specs/12). */
import { jsonFormData, toFormFile, type FileInput } from "../core/files.js";
import { defineOperations } from "../core/operations.js";
import type { RequestOptions } from "../core/request.js";
import { APIResource, pathOf } from "./base.js";
import type { JsonBody, JsonResult, MultipartBody, QueryParams } from "./types.js";

/** The non-file fields of a CSV batch upload; each value is sent as JSON (`mapping`, `global`, `dedupe`, ...). */
export type BatchCsvFields = Partial<
  Record<Exclude<keyof MultipartBody<"batches_csv">, "file">, unknown>
>;
export type BatchCsvPreviewFields = Partial<
  Record<Exclude<keyof MultipartBody<"batches_csv_preview">, "file">, unknown>
>;

export const BATCHES_OPERATIONS = defineOperations({
  batches_v1_create: "batches.v1Create",
  batches_v1_get: "batches.v1Get",
  batches_v1_stop: "batches.v1Stop",
  batches_create: "batches.create",
  batches_csv: "batches.csv",
  batches_csv_preview: "batches.csvPreview",
  batches_list: "batches.list",
  batches_validate: "batches.validate",
  batches_get: "batches.get",
  batches_calls: "batches.calls",
  batches_logs: "batches.logs",
  batches_stop: "batches.stop",
});

const CSV_NAME = "batch.csv";
const CSV_TYPE = "text/csv";

export class BatchesResource extends APIResource {
  /** `POST /v1/batches`: create a batch (v1 body). */
  v1Create(
    body: JsonBody<"batches_v1_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"batches_v1_create">> {
    return this.httpPost("/v1/batches", body, options);
  }

  /** `GET /v1/batches/{batch_id}`: a batch with its counters (v1 path). */
  v1Get(batchId: string, options?: RequestOptions): Promise<JsonResult<"batches_v1_get">> {
    return this.httpGet(pathOf("/v1/batches/{batch_id}", batchId), undefined, options);
  }

  /** `POST /v1/batches/{batch_id}/stop`: stop dispatching a batch (v1 path). */
  v1Stop(
    batchId: string,
    body?: JsonBody<"batches_v1_stop">,
    options?: RequestOptions,
  ): Promise<JsonResult<"batches_v1_stop">> {
    return this.httpPost(pathOf("/v1/batches/{batch_id}/stop", batchId), body, options);
  }

  /** `POST /v2/batches/create`: create a batch. */
  create(
    body: JsonBody<"batches_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"batches_create">> {
    return this.httpPost("/v2/batches/create", body, options);
  }

  /** `POST /v2/batches/csv`: create a batch from a CSV file (default name `batch.csv`, type `text/csv`). */
  csv(
    file: FileInput,
    fields: BatchCsvFields = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"batches_csv">> {
    const form = jsonFormData("file", toFormFile(file, CSV_NAME, CSV_TYPE), fields);
    return this.httpForm("/v2/batches/csv", form, options);
  }

  /** `POST /v2/batches/csv/preview`: parse a CSV and preview its rows without creating a batch. */
  csvPreview(
    file: FileInput,
    fields: BatchCsvPreviewFields = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"batches_csv_preview">> {
    const form = jsonFormData("file", toFormFile(file, CSV_NAME, CSV_TYPE), fields);
    return this.httpForm("/v2/batches/csv/preview", form, options);
  }

  /** `GET /v2/batches/list`: one page of batches (`take`, `cursor`). */
  list(
    params: QueryParams<"batches_list"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"batches_list">> {
    return this.httpGet("/v2/batches/list", params, options);
  }

  /** `POST /v2/batches/validate`: check a batch body without creating it. */
  validate(
    body: JsonBody<"batches_validate">,
    options?: RequestOptions,
  ): Promise<JsonResult<"batches_validate">> {
    return this.httpPost("/v2/batches/validate", body, options);
  }

  /** `GET /v2/batches/{batch_id}`: a batch with its counters. */
  get(batchId: string, options?: RequestOptions): Promise<JsonResult<"batches_get">> {
    return this.httpGet(pathOf("/v2/batches/{batch_id}", batchId), undefined, options);
  }

  /** `GET /v2/batches/{batch_id}/calls`: one page of the batch's calls (call-list filters). */
  calls(
    batchId: string,
    params: QueryParams<"batches_calls"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"batches_calls">> {
    return this.httpGet(pathOf("/v2/batches/{batch_id}/calls", batchId), params, options);
  }

  /** `GET /v2/batches/{batch_id}/logs`: one page of per-row dispatch logs. */
  logs(
    batchId: string,
    params: QueryParams<"batches_logs"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"batches_logs">> {
    return this.httpGet(pathOf("/v2/batches/{batch_id}/logs", batchId), params, options);
  }

  /** `POST /v2/batches/{batch_id}/stop`: stop dispatching a batch. */
  stop(
    batchId: string,
    body?: JsonBody<"batches_stop">,
    options?: RequestOptions,
  ): Promise<JsonResult<"batches_stop">> {
    return this.httpPost(pathOf("/v2/batches/{batch_id}/stop", batchId), body, options);
  }
}
