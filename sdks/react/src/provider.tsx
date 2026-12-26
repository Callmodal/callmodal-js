import { useEffect, useMemo, useRef, type ReactElement, type ReactNode } from "react";

import { CallModalContext } from "./context.js";
import { WidgetController } from "./controller.js";
import type { CallModalError } from "./errors.js";

export interface CallModalProviderProps {
  /** The widget's public key (`wgt_...`). Never an API key: those are refused. */
  widgetKey: string;
  /** Visitor JWT your server signed with the widget's identity secret. */
  userToken?: string | undefined;
  /**
   * `eager` (default) puts the widget on the page after the first render; `lazy` waits until a hook or
   * `<CallModalWidget>` needs it.
   */
  load?: "eager" | "lazy" | undefined;
  /** Open the panel as soon as the widget is ready (default: the widget's `open_on_load`). */
  defaultOpen?: boolean | undefined;
  /** Origin of the CallModal API (default `https://api.callmodal.com`). */
  apiBase?: string | undefined;
  /** Script URL (default `<apiBase>/widget/v1/widget.js`). */
  scriptUrl?: string | undefined;
  /** Subresource Integrity hash of the script (`sha384-...`), from the widget's embed code. */
  integrity?: string | undefined;
  /** Content Security Policy nonce for the script tag. */
  nonce?: string | undefined;
  /** Every error of the widget and of this package. */
  onError?: ((error: CallModalError) => void) | undefined;
  children?: ReactNode;
}

/**
 * Loads one CallModal widget for the hooks and components below it. The widget is a singleton per page, so render one
 * provider at a time. Unmounting it takes the widget off the page.
 */
export function CallModalProvider({
  widgetKey,
  userToken,
  load = "eager",
  defaultOpen,
  apiBase,
  scriptUrl,
  integrity,
  nonce,
  onError,
  children,
}: CallModalProviderProps): ReactElement {
  const controller = useMemo(
    () => new WidgetController({ widgetKey, defaultOpen, apiBase, scriptUrl, integrity, nonce }),
    [widgetKey, defaultOpen, apiBase, scriptUrl, integrity, nonce],
  );

  const errorHandler = useRef(onError);
  useEffect(() => {
    errorHandler.current = onError;
  });
  useEffect(
    () =>
      controller.on("error", (error) => {
        errorHandler.current?.(error);
      }),
    [controller],
  );
  useEffect(() => {
    controller.setUserToken(userToken);
  }, [controller, userToken]);
  useEffect(() => {
    if (load === "eager") {
      void controller.load();
    }
  }, [controller, load]);
  useEffect(
    () => () => {
      controller.release();
    },
    [controller],
  );

  return <CallModalContext.Provider value={controller}>{children}</CallModalContext.Provider>;
}
