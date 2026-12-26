/**
 * Codes this package raises itself. Errors of the widget and the API keep their own codes, for example
 * `MICROPHONE_DENIED`, `VOICE_UNAVAILABLE`, `CONTACT_REQUIRED` or `WIDGET_RATE_LIMITED`.
 */
export type CallModalErrorCode =
  | "INVALID_WIDGET_KEY"
  | "SECRET_KEY_IN_BROWSER"
  | "NO_BROWSER"
  | "SCRIPT_LOAD_FAILED"
  | "SCRIPT_LOAD_TIMEOUT"
  | "DOMAIN_NOT_ALLOWED"
  | "SESSION_FAILED"
  | "VOICE_UNSUPPORTED"
  | "VOICE_UNAVAILABLE"
  | "MUTE_UNAVAILABLE";

export class CallModalError extends Error {
  /** A `CallModalErrorCode`, or the code the widget reported. */
  readonly code: string;

  constructor(code: CallModalErrorCode | (string & {}), message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "CallModalError";
    this.code = code;
  }
}

export function toCallModalError(error: unknown): CallModalError {
  if (error instanceof CallModalError) {
    return error;
  }
  const message = error instanceof Error ? error.message : "The widget could not start.";
  return new CallModalError("SESSION_FAILED", message, { cause: error });
}

const WIDGET_KEY = /^wgt_.+$/;
const API_KEY = /^cm_(live|test)_/;

/** Refuses anything but a public widget key, above all an API key, before it can reach the page or the network. */
export function assertWidgetKey(key: string): void {
  if (API_KEY.test(key)) {
    throw new CallModalError(
      "SECRET_KEY_IN_BROWSER",
      "widgetKey is a secret API key. Never ship one to a browser: use the widget's public key (wgt_...) and rotate the API key.",
    );
  }
  if (!WIDGET_KEY.test(key)) {
    throw new CallModalError("INVALID_WIDGET_KEY", 'widgetKey must start with "wgt_".');
  }
}
