import { useContext, useEffect, useRef, type ReactElement } from "react";

import { CallModalContext, useController } from "./context.js";
import type { ControllerEvents } from "./controller.js";
import type { CallModalError } from "./errors.js";
import { CallModalProvider, type CallModalProviderProps } from "./provider.js";
import type { WidgetMessage } from "./types.js";

export interface CallModalWidgetEvents {
  onReady?: ((event: { visitor_id: string }) => void) | undefined;
  onOpen?: (() => void) | undefined;
  onClose?: (() => void) | undefined;
  onMessage?: ((message: WidgetMessage) => void) | undefined;
  onVoiceStart?: ((event: { call_id: string }) => void) | undefined;
  onVoiceEnd?: ((event: { call_id: string; reason: string }) => void) | undefined;
  onError?: ((error: CallModalError) => void) | undefined;
}

export interface CallModalWidgetProps
  extends
    CallModalWidgetEvents,
    Omit<CallModalProviderProps, "widgetKey" | "children" | "onError"> {
  /** Show or hide the panel. Leave it out to let the visitor decide; a visitor can still close an open panel. */
  open?: boolean | undefined;
  /** Needed only outside a `<CallModalProvider>`: the component then brings its own. */
  widgetKey?: string | undefined;
}

type MountProps = CallModalWidgetEvents & Pick<CallModalWidgetProps, "open">;

function WidgetMount({ open, ...handlers }: MountProps): null {
  const controller = useController("<CallModalWidget>");
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });
  useEffect(() => {
    const offs = [
      controller.on("ready", (event: ControllerEvents["ready"]) => latest.current.onReady?.(event)),
      controller.on("open", () => latest.current.onOpen?.()),
      controller.on("close", () => latest.current.onClose?.()),
      controller.on("message", (message) => latest.current.onMessage?.(message)),
      controller.on("voice_start", (event) => latest.current.onVoiceStart?.(event)),
      controller.on("voice_end", (event) => latest.current.onVoiceEnd?.(event)),
      controller.on("error", (error) => latest.current.onError?.(error)),
    ];
    void controller.load();
    return () => {
      for (const off of offs) {
        off();
      }
    };
  }, [controller]);
  useEffect(() => {
    if (open !== undefined) {
      controller.setOpen(open);
    }
  }, [controller, open]);
  return null;
}

/**
 * Puts the widget's launcher and panel on the page and reports its events. It renders no element of its own: the
 * widget draws itself in a shadow root at the end of `<body>`. Inside a provider it uses that provider's widget;
 * elsewhere pass `widgetKey` (and any other provider prop).
 */
export function CallModalWidget({
  widgetKey,
  userToken,
  load,
  defaultOpen,
  apiBase,
  scriptUrl,
  integrity,
  nonce,
  ...mount
}: CallModalWidgetProps): ReactElement {
  const inherited = useContext(CallModalContext);
  if (inherited !== null) {
    return <WidgetMount {...mount} />;
  }
  if (widgetKey === undefined) {
    throw new Error("<CallModalWidget> needs a <CallModalProvider> above it or a widgetKey.");
  }
  return (
    <CallModalProvider
      widgetKey={widgetKey}
      userToken={userToken}
      load={load}
      defaultOpen={defaultOpen}
      apiBase={apiBase}
      scriptUrl={scriptUrl}
      integrity={integrity}
      nonce={nonce}
    >
      <WidgetMount {...mount} />
    </CallModalProvider>
  );
}
