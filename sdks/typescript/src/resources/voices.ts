/**
 * `client.voices` (tag Voices): the voice library, instant clones and their samples, per-voice settings, previews,
 * and text to speech (specs/15). Audio answers resolve to the raw bytes as an `ArrayBuffer`.
 */
import { textFormData, toFormFiles, type FileInputs } from "../core/files.js";
import { defineOperations } from "../core/operations.js";
import type { RequestOptions } from "../core/request.js";
import { APIResource, pathOf } from "./base.js";
import type { FormFields, JsonBody, JsonResult, MultipartBody, QueryParams } from "./types.js";

type CloneForm = MultipartBody<"voices_clone">;

/**
 * The text fields of `voices.clone`: `labels` may be an object and `language_codes` an array (both sent as JSON),
 * `remove_background_noise` a boolean (sent as `true`/`false`).
 */
export type VoiceCloneFields = FormFields<
  CloneForm,
  "files" | "labels" | "language_codes" | "name"
> & {
  name: string;
  labels?: Readonly<Record<string, string>> | string | undefined;
  language_codes?: readonly string[] | string | undefined;
};
/** The text fields of `voices.samples.add` (`remove_background_noise`). */
export type VoiceSampleFields = FormFields<MultipartBody<"voices_samples_add">, "files">;

export const VOICES_OPERATIONS = defineOperations({
  voices_list: "voices.list",
  voices_clone: "voices.clone",
  voices_delete: "voices.delete",
  voices_get: "voices.get",
  voices_rate: "voices.rate",
  voices_rename: "voices.rename",
  voices_preview: "voices.preview",
  voices_samples_list: "voices.samples.list",
  voices_samples_add: "voices.samples.add",
  voices_samples_delete: "voices.samples.delete",
  voices_settings_get: "voices.settings.get",
  voices_settings_update: "voices.settings.update",
  tts_speak: "voices.speak",
  tts_audio_speech: "voices.audioSpeech",
});

const VOICE = "/v1/voices/{voice_id}";
const SAMPLE_NAME = "sample.mp3";

/** `client.voices.samples`: the audio samples behind a cloned voice. */
export class VoiceSamplesResource extends APIResource {
  /** `GET /v1/voices/{voice_id}/samples`: the voice's samples. */
  list(voiceId: string, options?: RequestOptions): Promise<JsonResult<"voices_samples_list">> {
    return this.httpGet(pathOf(`${VOICE}/samples`, voiceId), undefined, options);
  }

  /** `POST /v1/voices/{voice_id}/samples`: add samples (field `files`, repeated; default name `sample.mp3`). */
  add(
    voiceId: string,
    files: FileInputs,
    fields: VoiceSampleFields = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"voices_samples_add">> {
    const form = textFormData("files", toFormFiles(files, SAMPLE_NAME), fields);
    return this.httpForm(pathOf(`${VOICE}/samples`, voiceId), form, options);
  }

  /** `DELETE /v1/voices/{voice_id}/samples/{sample_id}`: remove one sample. */
  delete(
    voiceId: string,
    sampleId: string,
    options?: RequestOptions,
  ): Promise<JsonResult<"voices_samples_delete">> {
    return this.httpDelete(
      pathOf(`${VOICE}/samples/{sample_id}`, voiceId, sampleId),
      undefined,
      options,
    );
  }
}

/** `client.voices.settings`: the org's synthesis settings for one voice. */
export class VoiceSettingsResource extends APIResource {
  /** `GET /v1/voices/{voice_id}/settings`: the effective settings. */
  get(voiceId: string, options?: RequestOptions): Promise<JsonResult<"voices_settings_get">> {
    return this.httpGet(pathOf(`${VOICE}/settings`, voiceId), undefined, options);
  }

  /** `PATCH /v1/voices/{voice_id}/settings`: change some settings. */
  update(
    voiceId: string,
    body: JsonBody<"voices_settings_update">,
    options?: RequestOptions,
  ): Promise<JsonResult<"voices_settings_update">> {
    return this.httpPatch(pathOf(`${VOICE}/settings`, voiceId), body, options);
  }
}

export class VoicesResource extends APIResource {
  readonly samples = new VoiceSamplesResource(this.transport);
  readonly settings = new VoiceSettingsResource(this.transport);

  /** `GET /v1/voices`: one page of voices (`scope`, `search`, `language`, `gender`, `tag`, `limit`, `cursor`). */
  list(
    params: QueryParams<"voices_list"> = {},
    options?: RequestOptions,
  ): Promise<JsonResult<"voices_list">> {
    return this.httpGet("/v1/voices", params, options);
  }

  /**
   * `POST /v1/voices/clone`: create an instant voice clone from one or more samples (field `files`, repeated;
   * default name `sample.mp3`, the content type guessed from the file name).
   */
  clone(
    files: FileInputs,
    fields: VoiceCloneFields,
    options?: RequestOptions,
  ): Promise<JsonResult<"voices_clone">> {
    const form = textFormData("files", toFormFiles(files, SAMPLE_NAME), fields);
    return this.httpForm("/v1/voices/clone", form, options);
  }

  /** `DELETE /v1/voices/{voice_id}`: delete a cloned voice. */
  delete(voiceId: string, options?: RequestOptions): Promise<JsonResult<"voices_delete">> {
    return this.httpDelete(pathOf(VOICE, voiceId), undefined, options);
  }

  /** `GET /v1/voices/{voice_id}`: one voice. */
  get(voiceId: string, options?: RequestOptions): Promise<JsonResult<"voices_get">> {
    return this.httpGet(pathOf(VOICE, voiceId), undefined, options);
  }

  /** `POST /v1/voices/{voice_id}/rate`: rate a voice. */
  rate(
    voiceId: string,
    body: JsonBody<"voices_rate">,
    options?: RequestOptions,
  ): Promise<JsonResult<"voices_rate">> {
    return this.httpPost(pathOf(`${VOICE}/rate`, voiceId), body, options);
  }

  /** `POST /v1/voices/{voice_id}/rename`: rename a cloned voice. */
  rename(
    voiceId: string,
    body: JsonBody<"voices_rename">,
    options?: RequestOptions,
  ): Promise<JsonResult<"voices_rename">> {
    return this.httpPost(pathOf(`${VOICE}/rename`, voiceId), body, options);
  }

  /** `POST /v1/voices/{voice_id}/sample`: synthesize a short preview; the audio bytes. */
  preview(
    voiceId: string,
    body: JsonBody<"voices_preview">,
    options?: RequestOptions,
  ): Promise<ArrayBuffer> {
    return this.httpPostBinary(pathOf(`${VOICE}/sample`, voiceId), body, options);
  }

  /** `POST /v1/speak`: synthesize text; the audio bytes in the requested format. */
  speak(body: JsonBody<"tts_speak">, options?: RequestOptions): Promise<ArrayBuffer> {
    return this.httpPostBinary("/v1/speak", body, options);
  }

  /** `POST /v1/audio/speech`: OpenAI-compatible speech synthesis; the audio bytes. */
  audioSpeech(body: JsonBody<"tts_audio_speech">, options?: RequestOptions): Promise<ArrayBuffer> {
    return this.httpPostBinary("/v1/audio/speech", body, options);
  }
}
