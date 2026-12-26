/**
 * `client.widgets` (tag Widgets): web chat and voice widgets, their threads with human handoff, and the visitor API
 * (`/widget/v1/*`) a site calls with a session token instead of an API key (specs/22).
 */
import { defineOperations } from "../core/operations.js";
import type { PagePromise } from "../core/pagination.js";
import type { RequestOptions, RequestSpec } from "../core/request.js";
import { APIResource, pathOf } from "./base.js";
import type { JsonBody, JsonResult, PageItem, QueryParams } from "./types.js";

/**
 * The page a visitor request comes from. Browsers send `Origin` themselves and refuse to let scripts set it, so
 * `origin` is only for server-side runtimes (Node, Deno, Bun) and is sent only when given.
 */
export interface WidgetVisitorOrigin {
  origin?: string | undefined;
}

/** A visitor's session: the `session_token` of `widgets.sessionCreate`, sent as the bearer token. */
export interface WidgetVisitorSession extends WidgetVisitorOrigin {
  sessionToken: string;
}

/** `widgets.messagesList` visitor arguments: the session plus the `after` cursor. */
export type WidgetMessagesQuery = WidgetVisitorSession & QueryParams<"widget_messages_list">;

export const WIDGETS_OPERATIONS = defineOperations({
  widgets_list: "widgets.list",
  widgets_create: "widgets.create",
  widgets_delete: "widgets.delete",
  widgets_get: "widgets.get",
  widgets_update: "widgets.update",
  widgets_embed_code: "widgets.embedCode",
  widgets_rotate_identity_secret: "widgets.rotateIdentitySecret",
  widgets_rotate_key: "widgets.rotateKey",
  widget_threads_list: "widgets.threads.list",
  widget_threads_get: "widgets.threads.get",
  widget_threads_close: "widgets.threads.close",
  widget_threads_message: "widgets.threads.message",
  widget_threads_release: "widgets.threads.release",
  widget_session_create: "widgets.sessionCreate",
  widget_messages_list: "widgets.messagesList",
  widget_message_create: "widgets.messageCreate",
});

const WIDGET = "/v1/widget/{widget_id}";
const THREAD = `${WIDGET}/threads/{thread_id}`;
const VISITOR_MESSAGES = "/widget/v1/messages";

/** The headers of a visitor request: the session token replaces the API key; `Origin` only when given. */
function visitorHeaders(origin: string | undefined, sessionToken?: string): Record<string, string> {
  const headers: Record<string, string> = {};
  if (sessionToken !== undefined) {
    headers.Authorization = `Bearer ${sessionToken}`;
  }
  if (origin !== undefined) {
    headers.Origin = origin;
  }
  return headers;
}

/** `client.widgets.threads`: the conversations of one widget, for operators. */
export class WidgetThreadsResource extends APIResource {
  /** `GET /v1/widget/{widget_id}/threads`: every thread, page after page (`status`). */
  list(
    widgetId: string,
    params: QueryParams<"widget_threads_list"> = {},
    options?: RequestOptions,
  ): PagePromise<PageItem<"widget_threads_list">> {
    return this.httpPage(pathOf(`${WIDGET}/threads`, widgetId), params, options);
  }

  /** `GET /v1/widget/{widget_id}/threads/{thread_id}`: a thread with its messages. */
  get(
    widgetId: string,
    threadId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"widget_threads_get">> {
    return this.httpGet(pathOf(THREAD, widgetId, threadId), undefined, options);
  }

  /** `POST /v1/widget/{widget_id}/threads/{thread_id}/close`: close a thread. */
  close(
    widgetId: string,
    threadId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"widget_threads_close">> {
    return this.httpPost(pathOf(`${THREAD}/close`, widgetId, threadId), undefined, options);
  }

  /** `POST /v1/widget/{widget_id}/threads/{thread_id}/release`: hand a taken-over thread back to the agent. */
  release(
    widgetId: string,
    threadId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"widget_threads_release">> {
    return this.httpPost(pathOf(`${THREAD}/release`, widgetId, threadId), undefined, options);
  }

  /** `POST /v1/widget/{widget_id}/threads/{thread_id}/message`: reply as a human operator (takes the thread over). */
  message(
    widgetId: string,
    threadId: string,
    body: JsonBody<"widget_threads_message">,
    options?: RequestOptions,
  ): Promise<JsonResult<"widget_threads_message">> {
    return this.httpPost(pathOf(`${THREAD}/message`, widgetId, threadId), body, options);
  }
}

export class WidgetsResource extends APIResource {
  readonly threads = new WidgetThreadsResource(this.transport);

  /** `GET /v1/widget`: every widget, page after page. */
  list(
    params: QueryParams<"widgets_list"> = {},
    options?: RequestOptions,
  ): PagePromise<PageItem<"widgets_list">> {
    return this.httpPage("/v1/widget", params, options);
  }

  /** `POST /v1/widget`: create a widget. */
  create(
    body: JsonBody<"widgets_create">,
    options?: RequestOptions,
  ): Promise<JsonResult<"widgets_create">> {
    return this.httpPost("/v1/widget", body, options);
  }

  /** `DELETE /v1/widget/{widget_id}`: delete a widget. */
  delete(widgetId: string, options?: RequestOptions): Promise<JsonResult<"widgets_delete">> {
    return this.httpDelete(pathOf(WIDGET, widgetId), undefined, options);
  }

  /** `GET /v1/widget/{widget_id}`: one widget. */
  get(widgetId: string, options?: RequestOptions): Promise<JsonResult<"widgets_get">> {
    return this.httpGet(pathOf(WIDGET, widgetId), undefined, options);
  }

  /** `PATCH /v1/widget/{widget_id}`: change a widget's settings. */
  update(
    widgetId: string,
    body: JsonBody<"widgets_update">,
    options?: RequestOptions,
  ): Promise<JsonResult<"widgets_update">> {
    return this.httpPatch(pathOf(WIDGET, widgetId), body, options);
  }

  /** `GET /v1/widget/{widget_id}/embed_code`: the snippet that embeds the widget in a page. */
  embedCode(widgetId: string, options?: RequestOptions): Promise<JsonResult<"widgets_embed_code">> {
    return this.httpGet(pathOf(`${WIDGET}/embed_code`, widgetId), undefined, options);
  }

  /** `POST /v1/widget/{widget_id}/rotate_identity_secret`: a new identity-verification secret (shown once). */
  rotateIdentitySecret(
    widgetId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"widgets_rotate_identity_secret">> {
    return this.httpPost(pathOf(`${WIDGET}/rotate_identity_secret`, widgetId), undefined, options);
  }

  /** `POST /v1/widget/{widget_id}/rotate_key`: a new public key (the old one stops working). */
  rotateKey(widgetId: string, options?: RequestOptions): Promise<JsonResult<"widgets_rotate_key">> {
    return this.httpPost(pathOf(`${WIDGET}/rotate_key`, widgetId), undefined, options);
  }

  /** `POST /widget/v1/session` (visitor API): start a visitor session from the widget's public key. */
  sessionCreate(
    body: JsonBody<"widget_session_create">,
    visitor: WidgetVisitorOrigin = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"widget_session_create">> {
    const spec: RequestSpec = {
      method: "POST",
      path: "/widget/v1/session",
      json: body,
      headers: visitorHeaders(visitor.origin),
    };
    return this.call(spec, options);
  }

  /** `GET /widget/v1/messages` (visitor API): the session's messages after the `after` cursor. */
  messagesList(
    visitor: WidgetMessagesQuery,
    options?: RequestOptions,
  ): Promise<JsonResult<"widget_messages_list">> {
    const { sessionToken, origin, ...query } = visitor;
    const spec: RequestSpec = {
      method: "GET",
      path: VISITOR_MESSAGES,
      query,
      headers: visitorHeaders(origin, sessionToken),
    };
    return this.call(spec, options);
  }

  /** `POST /widget/v1/messages` (visitor API): send a visitor message; the agent's reply follows. */
  messageCreate(
    body: JsonBody<"widget_message_create">,
    visitor: WidgetVisitorSession,
    options?: RequestOptions,
  ): Promise<JsonResult<"widget_message_create">> {
    const spec: RequestSpec = {
      method: "POST",
      path: VISITOR_MESSAGES,
      json: body,
      headers: visitorHeaders(visitor.origin, visitor.sessionToken),
    };
    return this.call(spec, options);
  }
}
