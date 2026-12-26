/**
 * Type helpers over the generated `operations` of `schema.d.ts` (specs/26 §3): every resource signature reads its
 * body, query, and result types from the OpenAPI document instead of hand-written copies, so a regenerated schema
 * retypes the SDK.
 */
import type { operations } from "../schema.js";

export type OperationId = keyof operations;

type Op<K extends OperationId> = operations[K];

/** The `application/json` request body of `K` (`never` when it has none). */
export type JsonBody<K extends OperationId> = [NonNullable<Op<K>["requestBody"]>] extends [never]
  ? never
  : NonNullable<Op<K>["requestBody"]> extends { content: { "application/json": infer B } }
    ? B
    : never;

/** The `multipart/form-data` request body of `K` (`never` when it has none). */
export type MultipartBody<K extends OperationId> = [NonNullable<Op<K>["requestBody"]>] extends [
  never,
]
  ? never
  : NonNullable<Op<K>["requestBody"]> extends { content: { "multipart/form-data": infer B } }
    ? B
    : never;

/** The query parameters of `K` (`never` when it takes none). */
export type QueryParams<K extends OperationId> = [
  NonNullable<Op<K>["parameters"]["query"]>,
] extends [never]
  ? never
  : NonNullable<Op<K>["parameters"]["query"]>;

type Success<K extends OperationId> = Op<K>["responses"] extends { 200: infer R }
  ? R
  : Op<K>["responses"] extends { 201: infer R }
    ? R
    : Op<K>["responses"] extends { 202: infer R }
      ? R
      : never;

/** The raw `application/json` body of `K`'s success answer (200, else 201, else 202). */
export type RawResult<K extends OperationId> =
  Success<K> extends { content: { "application/json": infer T } } ? T : never;

type EnvelopeKey = "data" | "errors" | "pagination" | "meta" | "request_id";

/** `T["data"]` when `T` is an envelope (only envelope keys), else `T`: the type-level `unwrapEnvelope`. */
export type Unwrapped<T> = T extends { data: infer D }
  ? [Exclude<keyof T, EnvelopeKey>] extends [never]
    ? D
    : T
  : T;

/** What a method of `K` resolves to: the success body, unwrapped from its envelope. */
export type JsonResult<K extends OperationId> = Unwrapped<RawResult<K>>;

/** The item type of an envelope list (`PageResponse_*`'s `data`). */
export type PageItem<K extends OperationId> =
  RawResult<K> extends { data: (infer I)[] } ? I : never;

/**
 * The non-file fields of a multipart body, every one optional and accepting `undefined` (nullish fields are not
 * sent).
 */
export type FormFields<T, FileField extends keyof T> = {
  [K in Exclude<keyof T, FileField>]?: T[K] | undefined;
};
