import { useCallback, useMemo } from "react";

import { useController, useSnapshot } from "./context.js";
import type { CallModalError } from "./errors.js";
import type {
  CallState,
  ChatMessage,
  IdentifyData,
  TranscriptLine,
  WidgetStatus,
} from "./types.js";

export interface UseCallModal {
  status: WidgetStatus;
  /** The latest error, whichever part it came from. */
  error: CallModalError | null;
  /** The anonymous id the widget keeps for this browser, once the session exists. */
  visitorId: string | null;
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
  /** Pass what you know about the visitor; before the widget is ready it is kept and sent then. */
  identify: (data: IdentifyData) => void;
  /** Load the widget now (`load="lazy"`), or try again after `failed`. Never rejects. */
  load: () => Promise<void>;
}

/** The widget itself: its status, its panel, and who the visitor is. */
export function useCallModal(): UseCallModal {
  const controller = useController("useCallModal");
  const { status, error, visitorId, isOpen } = useSnapshot(controller);
  const actions = useMemo(
    () => ({
      open: () => {
        controller.setOpen(true);
      },
      close: () => {
        controller.setOpen(false);
      },
      toggle: controller.toggle,
      identify: controller.identify,
      load: async () => {
        await controller.load();
      },
    }),
    [controller],
  );
  return { status, error, visitorId, isOpen, ...actions };
}

export interface UseCallModalCall {
  state: CallState;
  /** The id of the call, as in your call logs and webhooks, once it is active. */
  callId: string | null;
  /**
   * Why the call ended: the reason the widget reported, `cancelled` for a call ended while connecting, or `null`
   * when the widget did not confirm the end in time.
   */
  endReason: string | null;
  /** What kept the call from starting (`state` is `error`), or a failed mute. */
  error: CallModalError | null;
  /**
   * The lines of both sides so far; kept after the call until the next one starts. A line that is not `final` yet is
   * replaced in place, so use `id` as its key.
   */
  transcript: readonly TranscriptLine[];
  isMuted: boolean;
  /** Whether the microphone of this call can be muted: true from the moment the widget starts the call. */
  canMute: boolean;
  /** Start a call. Never rejects: follow `state` and `error`. */
  start: () => Promise<void>;
  end: () => void;
  mute: () => void;
  unmute: () => void;
  toggleMute: () => void;
}

/** A browser voice call with the widget's agent. The widget must have `voice_enabled`. */
export function useCallModalCall(): UseCallModalCall {
  const controller = useController("useCallModalCall");
  const { call } = useSnapshot(controller);
  const mute = useCallback(() => {
    controller.setMuted(true);
  }, [controller]);
  const unmute = useCallback(() => {
    controller.setMuted(false);
  }, [controller]);
  const toggleMute = useCallback(() => {
    controller.setMuted(!controller.getSnapshot().call.isMuted);
  }, [controller]);
  return {
    ...call,
    start: controller.startCall,
    end: controller.endCall,
    mute,
    unmute,
    toggleMute,
  };
}

export interface UseCallModalChat {
  status: WidgetStatus;
  /**
   * The conversation, oldest first: a returning visitor's recent thread, the greeting, and both sides' messages. A
   * reply appears once it is complete.
   */
  messages: readonly ChatMessage[];
  error: CallModalError | null;
  /** Send a message (1 to 2,000 characters). Resolves to `false` when it was refused; see `error`. */
  sendMessage: (text: string) => Promise<boolean>;
}

/** The text conversation with the widget's agent, for a chat interface of your own. */
export function useCallModalChat(): UseCallModalChat {
  const controller = useController("useCallModalChat");
  const { status, messages, error } = useSnapshot(controller);
  return { status, messages, error, sendMessage: controller.sendMessage };
}
