/**
 * `client.knowledge` (tag Knowledge): knowledge bases, their documents, retrieval and chat, plus the compat
 * `/v1/knowledgebases` vector stores under `client.knowledge.vectors` (specs/14).
 */
import {
  textFormData,
  toFormFile,
  toFormFiles,
  type FileInput,
  type FileInputs,
} from "../core/files.js";
import { defineOperations } from "../core/operations.js";
import type { PagePromise } from "../core/pagination.js";
import type { RequestOptions } from "../core/request.js";
import { APIResource, pathOf } from "./base.js";
import type {
  FormFields,
  JsonBody,
  JsonResult,
  MultipartBody,
  PageItem,
  QueryParams,
} from "./types.js";

/** The text fields of `knowledge.upload` (`name`, `description`, `kb_id` to add to an existing base). */
export type KnowledgeUploadFields = FormFields<MultipartBody<"knowledge_upload">, "file">;
/** The text fields of `knowledge.vectors.upload` (`name`, `description`). */
export type VectorUploadFields = FormFields<MultipartBody<"knowledgebases_upload">, "file">;

export const KNOWLEDGE_OPERATIONS = defineOperations({
  knowledge_list: "knowledge.list",
  knowledge_create: "knowledge.create",
  knowledge_crawl: "knowledge.crawl",
  knowledge_crawl_discover: "knowledge.crawlDiscover",
  knowledge_text: "knowledge.text",
  knowledge_upload: "knowledge.upload",
  knowledge_delete: "knowledge.delete",
  knowledge_get: "knowledge.get",
  knowledge_update: "knowledge.update",
  knowledge_chat: "knowledge.chat",
  knowledge_search: "knowledge.search",
  knowledge_documents_list: "knowledge.documents.list",
  knowledge_documents_delete: "knowledge.documents.delete",
  knowledge_documents_refresh: "knowledge.documents.refresh",
  knowledgebases_list: "knowledge.vectors.list",
  knowledgebases_create: "knowledge.vectors.create",
  knowledgebases_upload: "knowledge.vectors.upload",
  knowledgebases_delete: "knowledge.vectors.delete",
  knowledgebases_get: "knowledge.vectors.get",
  knowledgebases_update: "knowledge.vectors.update",
});

const KB = "/v1/knowledge/{kb_id}";
const DOCUMENT = `${KB}/documents/{doc_id}`;
const VECTOR = "/v1/knowledgebases/{vector_id}";
const DOCUMENT_NAME = "document.txt";

/** `client.knowledge.documents`: the documents of one knowledge base. */
export class KnowledgeDocumentsResource extends APIResource {
  /** `GET /v1/knowledge/{kb_id}/documents`: every document of the base, page after page. */
  list(
    kbId: string,
    params: QueryParams<"knowledge_documents_list"> = {},
    options?: RequestOptions,
  ): PagePromise<PageItem<"knowledge_documents_list">> {
    return this.httpPage(pathOf(`${KB}/documents`, kbId), params, options);
  }

  /** `DELETE /v1/knowledge/{kb_id}/documents/{doc_id}`: remove a document and its chunks. */
  delete(
    kbId: string,
    docId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"knowledge_documents_delete">> {
    return this.httpDelete(pathOf(DOCUMENT, kbId, docId), undefined, options);
  }

  /** `POST /v1/knowledge/{kb_id}/documents/{doc_id}/refresh`: re-fetch and re-index a crawled document. */
  refresh(
    kbId: string,
    docId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"knowledge_documents_refresh">> {
    return this.httpPost(pathOf(`${DOCUMENT}/refresh`, kbId, docId), undefined, options);
  }
}

/** `client.knowledge.vectors`: the compat `/v1/knowledgebases` vector stores. */
export class KnowledgeVectorsResource extends APIResource {
  /** `GET /v1/knowledgebases`: one page of vector stores (`limit`, `cursor`). */
  list(
    params: QueryParams<"knowledgebases_list"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"knowledgebases_list">> {
    return this.httpGet("/v1/knowledgebases", params, options);
  }

  /** `POST /v1/knowledgebases`: create a vector store from text. */
  create(
    body: JsonBody<"knowledgebases_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"knowledgebases_create">> {
    return this.httpPost("/v1/knowledgebases", body, options);
  }

  /** `POST /v1/knowledgebases/upload`: create a vector store from one file (default name `document.txt`). */
  upload(
    file: FileInput,
    fields: VectorUploadFields = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"knowledgebases_upload">> {
    const form = textFormData("file", [toFormFile(file, DOCUMENT_NAME)], fields);
    return this.httpForm("/v1/knowledgebases/upload", form, options);
  }

  /** `DELETE /v1/knowledgebases/{vector_id}`: delete a vector store. */
  delete(vectorId: string, options?: RequestOptions): Promise<JsonResult<"knowledgebases_delete">> {
    return this.httpDelete(pathOf(VECTOR, vectorId), undefined, options);
  }

  /** `GET /v1/knowledgebases/{vector_id}`: one vector store. */
  get(vectorId: string, options?: RequestOptions): Promise<JsonResult<"knowledgebases_get">> {
    return this.httpGet(pathOf(VECTOR, vectorId), undefined, options);
  }

  /** `POST /v1/knowledgebases/{vector_id}`: rename or re-describe a vector store. */
  update(
    vectorId: string,
    body: JsonBody<"knowledgebases_update">,
    options?: RequestOptions,
  ): Promise<JsonResult<"knowledgebases_update">> {
    return this.httpPost(pathOf(VECTOR, vectorId), body, options);
  }
}

export class KnowledgeResource extends APIResource {
  readonly documents = new KnowledgeDocumentsResource(this.transport);
  readonly vectors = new KnowledgeVectorsResource(this.transport);

  /** `GET /v1/knowledge`: every knowledge base, page after page (`type`, `status`, `limit`). */
  list(
    params: QueryParams<"knowledge_list"> = {},
    options?: RequestOptions,
  ): PagePromise<PageItem<"knowledge_list">> {
    return this.httpPage("/v1/knowledge", params, options);
  }

  /** `POST /v1/knowledge`: create an empty knowledge base. */
  create(
    body: JsonBody<"knowledge_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"knowledge_create">> {
    return this.httpPost("/v1/knowledge", body, options);
  }

  /** `POST /v1/knowledge/crawl`: crawl web pages into a knowledge base. */
  crawl(
    body: JsonBody<"knowledge_crawl">,
    options?: RequestOptions,
  ): Promise<JsonResult<"knowledge_crawl">> {
    return this.httpPost("/v1/knowledge/crawl", body, options);
  }

  /** `POST /v1/knowledge/crawl/discover`: list the pages a crawl would fetch, without ingesting them. */
  crawlDiscover(
    body: JsonBody<"knowledge_crawl_discover">,
    options?: RequestOptions,
  ): Promise<JsonResult<"knowledge_crawl_discover">> {
    return this.httpPost("/v1/knowledge/crawl/discover", body, options);
  }

  /** `POST /v1/knowledge/text`: ingest raw text. */
  text(
    body: JsonBody<"knowledge_text">,
    options?: RequestOptions,
  ): Promise<JsonResult<"knowledge_text">> {
    return this.httpPost("/v1/knowledge/text", body, options);
  }

  /**
   * `POST /v1/knowledge/upload`: ingest one or more files (field `file`, repeated; default name `document.txt`, the
   * content type guessed from the file name), into a new base or the one named by `fields.kb_id`.
   */
  upload(
    files: FileInputs,
    fields: KnowledgeUploadFields = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"knowledge_upload">> {
    const form = textFormData("file", toFormFiles(files, DOCUMENT_NAME), fields);
    return this.httpForm("/v1/knowledge/upload", form, options);
  }

  /** `DELETE /v1/knowledge/{kb_id}`: delete a knowledge base. */
  delete(kbId: string, options?: RequestOptions): Promise<JsonResult<"knowledge_delete">> {
    return this.httpDelete(pathOf(KB, kbId), undefined, options);
  }

  /** `GET /v1/knowledge/{kb_id}`: a knowledge base with its ingestion state. */
  get(kbId: string, options?: RequestOptions): Promise<JsonResult<"knowledge_get">> {
    return this.httpGet(pathOf(KB, kbId), undefined, options);
  }

  /** `PATCH /v1/knowledge/{kb_id}`: rename or re-describe a knowledge base. */
  update(
    kbId: string,
    body: JsonBody<"knowledge_update">,
    options?: RequestOptions,
  ): Promise<JsonResult<"knowledge_update">> {
    return this.httpPatch(pathOf(KB, kbId), body, options);
  }

  /** `POST /v1/knowledge/{kb_id}/chat`: answer a question from the base, with citations. */
  chat(
    kbId: string,
    body: JsonBody<"knowledge_chat">,
    options?: RequestOptions,
  ): Promise<JsonResult<"knowledge_chat">> {
    return this.httpPost(pathOf(`${KB}/chat`, kbId), body, options);
  }

  /** `POST /v1/knowledge/{kb_id}/search`: the chunks closest to a query. */
  search(
    kbId: string,
    body: JsonBody<"knowledge_search">,
    options?: RequestOptions,
  ): Promise<JsonResult<"knowledge_search">> {
    return this.httpPost(pathOf(`${KB}/search`, kbId), body, options);
  }
}
