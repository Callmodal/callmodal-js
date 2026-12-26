/** `client.calls` (tag Calls): send, list, inspect, control and stream calls (specs/26 §2.2; specs/05, specs/19 §9). */
import { CallList, type CallListResponse } from "../core/call-list.js";
import { defineOperations } from "../core/operations.js";
import type { RequestOptions } from "../core/request.js";
import type { EventStream, ServerSentEvent } from "../core/streaming.js";
import type { components } from "../schema.js";
import { APIResource, pathOf, type EncryptedKeyOptions, type StreamOptions } from "./base.js";
import type { JsonBody, JsonResult, QueryParams } from "./types.js";

export type CallObject = components["schemas"]["CallObject"];
export type SendCallRequest = components["schemas"]["SendCallRequest"];
export type SendCallResponse = components["schemas"]["SendCallResponse"];
export type TranscriptResponse = components["schemas"]["TranscriptResponse"];
/** One live call event: the specs/19 §5 `compat-live` body plus `type`, the SSE event name. */
export type CallLiveEvent = components["schemas"]["LiveEventWebhook"] & { type: string };
export type TextTranscriptFormat = "text" | "srt" | "vtt";

/** Options of `calls.send`: the request options plus the BYO Telnyx `encryptedKey`. */
export type SendCallOptions = EncryptedKeyOptions;

export const CALLS_OPERATIONS = defineOperations({
  calls_list: "calls.list",
  calls_send: "calls.send",
  calls_active: "calls.active",
  calls_stop_active: "calls.stopActive",
  calls_analyze_batch: "calls.analyzeBatch",
  calls_analyze_batch_get: "calls.analyzeBatchGet",
  calls_export: "calls.export",
  calls_get: "calls.get",
  calls_analyze: "calls.analyze",
  calls_control: "calls.control",
  calls_events: "calls.eventsList",
  calls_events_stream: "calls.events",
  calls_recording: "calls.recording",
  calls_stop: "calls.stop",
  calls_transcript: "calls.transcript",
  calls_transcript_token: "calls.transcriptToken",
  calls_memory_changes: "calls.memoryChanges",
});

function liveEvent(event: ServerSentEvent): CallLiveEvent {
  const payload = event.json();
  const body =
    typeof payload === "object" && payload !== null && !Array.isArray(payload) ? payload : {};
  return { ...body, type: event.event } as CallLiveEvent;
}

export class CallsResource extends APIResource {
  /**
   * `GET /v1/calls`: the calls matching the filters; `await` for the first page (with `total_count`), `for await`
   * for every call of every page (`limit` is the page size).
   */
  list(params: QueryParams<"calls_list"> = {}, options?: RequestOptions): CallList {
    return new CallList(
      (query) => this.httpGet<CallListResponse>("/v1/calls", query, options),
      params,
    );
  }

  /** `POST /v1/calls`: place an outbound call. */
  send(body: SendCallRequest, options?: SendCallOptions): Promise<SendCallResponse> {
    return this.httpPostWithKey("/v1/calls", body, options);
  }

  /** `GET /v1/calls/active`: the org's calls in progress. */
  active(options?: RequestOptions): Promise<JsonResult<"calls_active">> {
    return this.httpGet("/v1/calls/active", undefined, options);
  }

  /** `POST /v1/calls/active/stop`: hang up every active call (or the listed ones). */
  stopActive(
    body?: JsonBody<"calls_stop_active">,
    options?: RequestOptions,
  ): Promise<JsonResult<"calls_stop_active">> {
    return this.httpPost("/v1/calls/active/stop", body, options);
  }

  /** `POST /v1/calls/analyze`: start a post-call analysis over many calls. */
  analyzeBatch(
    body: JsonBody<"calls_analyze_batch">,
    options?: RequestOptions,
  ): Promise<JsonResult<"calls_analyze_batch">> {
    return this.httpPost("/v1/calls/analyze", body, options);
  }

  /** `GET /v1/calls/analyze/{analysis_id}`: progress and answers of a batch analysis. */
  analyzeBatchGet(
    analysisId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"calls_analyze_batch_get">> {
    return this.httpGet(pathOf("/v1/calls/analyze/{analysis_id}", analysisId), undefined, options);
  }

  /** `GET /v1/calls/export`: the matching calls as CSV text. */
  export(params: QueryParams<"calls_export"> = {}, options?: RequestOptions): Promise<string> {
    return this.call<string>(
      { method: "GET", path: "/v1/calls/export", query: params, accept: "text" },
      options,
    );
  }

  /** `GET /v1/calls/{call_id}`: the Call Object (specs/19 §3). */
  get(callId: string, options?: RequestOptions): Promise<CallObject> {
    return this.httpGet(pathOf("/v1/calls/{call_id}", callId), undefined, options);
  }

  /** `POST /v1/calls/{call_id}/analyze`: answer questions about a finished call. */
  analyze(
    callId: string,
    body: JsonBody<"calls_analyze">,
    options?: RequestOptions,
  ): Promise<JsonResult<"calls_analyze">> {
    return this.httpPost(pathOf("/v1/calls/{call_id}/analyze", callId), body, options);
  }

  /** `POST /v1/calls/{call_id}/control`: steer a live call (say, transfer, takeover, ...). */
  control(
    callId: string,
    body: JsonBody<"calls_control">,
    options?: RequestOptions,
  ): Promise<JsonResult<"calls_control">> {
    return this.httpPost(pathOf("/v1/calls/{call_id}/control", callId), body, options);
  }

  /** `GET /v1/calls/{call_id}/events`: a page of the call's recorded events (`after_seq` cursor). */
  eventsList(
    callId: string,
    params: QueryParams<"calls_events"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"calls_events">> {
    return this.httpGet(pathOf("/v1/calls/{call_id}/events", callId), params, options);
  }

  /** `GET /v1/calls/{call_id}/events/stream`: live events over SSE, resumed with `Last-Event-ID`. */
  events(callId: string, options?: StreamOptions): EventStream<CallLiveEvent> {
    const path = pathOf("/v1/calls/{call_id}/events/stream", callId);
    return this.stream({ method: "GET", path }, liveEvent, options);
  }

  /** `GET /v1/calls/{call_id}/recording`: a signed recording URL (`format`, `channel`). */
  recording(
    callId: string,
    params: QueryParams<"calls_recording"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"calls_recording">> {
    return this.httpGet(pathOf("/v1/calls/{call_id}/recording", callId), params, options);
  }

  /** `POST /v1/calls/{call_id}/stop`: hang up a call. */
  stop(callId: string, options?: RequestOptions): Promise<JsonResult<"calls_stop">> {
    return this.httpPost(pathOf("/v1/calls/{call_id}/stop", callId), undefined, options);
  }

  /** `GET /v1/calls/{call_id}/transcript`: the JSON transcript, or text/SRT/VTT as a string. */
  transcript(
    callId: string,
    params?: { format?: "json" },
    options?: RequestOptions,
  ): Promise<TranscriptResponse>;
  transcript(
    callId: string,
    params: { format: TextTranscriptFormat },
    options?: RequestOptions,
  ): Promise<string>;
  transcript(
    callId: string,
    params: { format?: "json" | TextTranscriptFormat } = {},
    options?: RequestOptions,
  ): Promise<TranscriptResponse | string> {
    const format = params.format ?? "json";
    return this.call<TranscriptResponse | string>(
      {
        method: "GET",
        path: pathOf("/v1/calls/{call_id}/transcript", callId),
        query: { format },
        accept: format === "json" ? "json" : "text",
      },
      options,
    );
  }

  /** `POST /v1/calls/{call_id}/transcript/token`: a short-lived token for the live transcript socket. */
  transcriptToken(
    callId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"calls_transcript_token">> {
    return this.httpPost(
      pathOf("/v1/calls/{call_id}/transcript/token", callId),
      undefined,
      options,
    );
  }

  /** `GET /v1/calls/{call_id}/memory_changes`: the memory changes the call caused (specs/20). */
  memoryChanges(
    callId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"calls_memory_changes">> {
    return this.httpGet(pathOf("/v1/calls/{call_id}/memory_changes", callId), undefined, options);
  }
}
