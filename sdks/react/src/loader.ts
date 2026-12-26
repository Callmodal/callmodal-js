/** Loads the widget script once per document and hands out its API. */
import { CallModalError } from "./errors.js";
import type { WidgetApi } from "./types.js";

export const DEFAULT_API_BASE = "https://api.callmodal.com";
export const WIDGET_SCRIPT_PATH = "/widget/v1/widget.js";
export const DEFAULT_SCRIPT_TIMEOUT_MS = 30_000;

export interface LoadWidgetOptions {
  /** Origin of the CallModal API (default `https://api.callmodal.com`). */
  apiBase?: string | undefined;
  /** Script URL; defaults to `<apiBase>/widget/v1/widget.js`. */
  scriptUrl?: string | undefined;
  /** Subresource Integrity hash (`sha384-...`) from the widget's embed code; the script is then fetched with CORS. */
  integrity?: string | undefined;
  /** Content Security Policy nonce for the script tag. */
  nonce?: string | undefined;
  /** Give up after this long, in milliseconds (default 30 000). */
  timeoutMs?: number | undefined;
}

const pending = new WeakMap<Document, Promise<WidgetApi>>();

/** The widget API the page already has, if any. */
export function presentWidget(doc: Document): WidgetApi | null {
  const view = doc.defaultView as { CallModalWidget?: WidgetApi } | null;
  return view?.CallModalWidget ?? null;
}

function requestScript(doc: Document, options: LoadWidgetOptions): Promise<WidgetApi> {
  return new Promise<WidgetApi>((resolve, reject) => {
    const script = doc.createElement("script");
    const fail = (error: CallModalError): void => {
      clearTimeout(timer);
      script.remove();
      reject(error);
    };
    const timer = setTimeout(() => {
      fail(new CallModalError("SCRIPT_LOAD_TIMEOUT", "The widget script took too long to load."));
    }, options.timeoutMs ?? DEFAULT_SCRIPT_TIMEOUT_MS);
    script.async = true;
    if (options.integrity !== undefined) {
      script.integrity = options.integrity;
      script.crossOrigin = "anonymous";
    }
    if (options.nonce !== undefined) {
      script.nonce = options.nonce;
    }
    script.addEventListener("load", () => {
      const api = presentWidget(doc);
      if (api === null) {
        fail(new CallModalError("SCRIPT_LOAD_FAILED", "The widget script loaded without its API."));
        return;
      }
      clearTimeout(timer);
      resolve(api);
    });
    script.addEventListener("error", () => {
      fail(new CallModalError("SCRIPT_LOAD_FAILED", "The widget script could not be loaded."));
    });
    script.src =
      options.scriptUrl ??
      `${(options.apiBase ?? DEFAULT_API_BASE).replace(/\/+$/, "")}${WIDGET_SCRIPT_PATH}`;
    doc.head.append(script);
  });
}

/**
 * The widget API, requesting the script on the first call for this document. Later calls share it, whatever their
 * options; a failed load can be retried. Rejects with a `CallModalError` (`NO_BROWSER` during a server render).
 */
export function loadWidgetScript(options: LoadWidgetOptions = {}): Promise<WidgetApi> {
  if (typeof document === "undefined") {
    return Promise.reject(
      new CallModalError("NO_BROWSER", "The CallModal widget only runs in a browser."),
    );
  }
  const doc = document;
  const present = presentWidget(doc);
  if (present !== null) {
    return Promise.resolve(present);
  }
  const running = pending.get(doc);
  if (running !== undefined) {
    return running;
  }
  const started = requestScript(doc, options).finally(() => {
    pending.delete(doc);
  });
  pending.set(doc, started);
  return started;
}
