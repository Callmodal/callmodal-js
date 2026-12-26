/**
 * Multipart uploads (specs/26 §3, Decisions P18-T03b and P18-T03c): the accepted file inputs, content types guessed
 * from file names, and the two `FormData` encodings of the API — the batch CSV endpoints read every other field as a
 * JSON value (Decision P18-T02b item 7), the knowledge and voice uploads read plain text fields (Decision P18-T02c
 * item 4).
 */

/** Raw file content: bytes, a `Blob`/`File`, or text (for example CSV). */
export type FileContent = Blob | Uint8Array | ArrayBuffer | string;

/** A file to upload; the object form names the file and its content type. */
export type FileInput =
  FileContent | { filename: string; content: FileContent; contentType?: string | undefined };

/** One file or several (an upload field that repeats). */
export type FileInputs = FileInput | readonly FileInput[];

/** A file part: the content and the file name it is sent under. */
export type FormFile = [Blob, string];

const OCTET_STREAM = "application/octet-stream";

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  pdf: "application/pdf",
  txt: "text/plain",
  md: "text/markdown",
  markdown: "text/markdown",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  html: "text/html",
  htm: "text/html",
  csv: "text/csv",
  json: "application/json",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  flac: "audio/flac",
  webm: "audio/webm",
};

/** The content type of `filename` from its extension (case-insensitive); `application/octet-stream` when unknown. */
export function guessContentType(filename: string): string {
  const dot = filename.lastIndexOf(".");
  const extension = dot === -1 ? "" : filename.slice(dot + 1).toLowerCase();
  return CONTENT_TYPES[extension] ?? OCTET_STREAM;
}

function isFile(value: unknown): value is File {
  return typeof File !== "undefined" && value instanceof File;
}

function asBlob(content: FileContent, type: string): Blob {
  if (content instanceof Blob && (content.type !== "" || type === "")) {
    return content;
  }
  const part: BlobPart = content instanceof Uint8Array ? new Uint8Array(content) : content;
  return new Blob([part], { type });
}

/**
 * The `[blob, filename]` of a file part: a `File` keeps its name and type, a `Blob` its type; others get
 * `defaultName` unless the object form names them. A missing type is `defaultType`, or guessed from the resolved file
 * name when `defaultType` is omitted.
 */
export function toFormFile(input: FileInput, defaultName: string, defaultType?: string): FormFile {
  const typeOf = (filename: string): string => defaultType ?? guessContentType(filename);
  if (isFile(input)) {
    const filename = input.name || defaultName;
    return [asBlob(input, input.type === "" ? typeOf(filename) : input.type), filename];
  }
  if (typeof input === "object" && "filename" in input) {
    return [asBlob(input.content, input.contentType ?? typeOf(input.filename)), input.filename];
  }
  return [asBlob(input, typeOf(defaultName)), defaultName];
}

/** Every file of `inputs` as a file part (types guessed from the file names). */
export function toFormFiles(inputs: FileInputs, defaultName: string): FormFile[] {
  const list: readonly FileInput[] = Array.isArray(inputs) ? inputs : [inputs as FileInput];
  return list.map((input) => toFormFile(input, defaultName));
}

/** `FormData` with the file under `field` and every non-nullish entry of `values` JSON-encoded. */
export function jsonFormData(
  field: string,
  file: FormFile,
  values: Readonly<Record<string, unknown>> = {},
): FormData {
  const form = new FormData();
  form.append(field, file[0], file[1]);
  for (const [name, value] of Object.entries(values)) {
    if (value !== null && value !== undefined) {
      form.append(name, JSON.stringify(value));
    }
  }
  return form;
}

function textValue(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "boolean" || typeof value === "number") {
    return String(value);
  }
  return JSON.stringify(value);
}

/**
 * `FormData` with each file under `field` (repeated) and every non-nullish entry of `values` as plain text: strings
 * as they are, booleans as `true`/`false`, numbers in decimal, objects and arrays JSON-encoded.
 */
export function textFormData(
  field: string,
  files: readonly FormFile[],
  values: Readonly<Record<string, unknown>> = {},
): FormData {
  const form = new FormData();
  for (const [blob, filename] of files) {
    form.append(field, blob, filename);
  }
  for (const [name, value] of Object.entries(values)) {
    if (value !== null && value !== undefined) {
      form.append(name, textValue(value));
    }
  }
  return form;
}
