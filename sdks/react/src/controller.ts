/**
 * The state behind the provider and the hooks: loads the widget, follows its events, and runs the call state machine.
 * It is framework-free (a store with `subscribe` and `getSnapshot`), so every hook reads one consistent snapshot.
 */
import { assertWidgetKey, CallModalError, toCallModalError } from "./errors.js";
import { loadWidgetScript, type LoadWidgetOptions } from "./loader.js";
import { captureMicrophone, setTracksMuted, voiceSupported } from "./microphone.js";
import { watchCaptions, withLine } from "./transcript.js";
import type {
  CallState,
  ChatMessage,
  IdentifyData,
  TranscriptLine,
  WidgetApi,
  WidgetChatBubble,
  WidgetEventName,
  WidgetEvents,
  WidgetHandle,
  WidgetInitOptions,
  WidgetStatus,
} from "./types.js";

export interface ControllerOptions extends LoadWidgetOptions {
  widgetKey: string;
  defaultOpen?: boolean | undefined;
}

export interface CallSnapshot {
  readonly state: CallState;
  readonly callId: string | null;
  readonly endReason: string | null;
  readonly error: CallModalError | null;
  readonly transcript: readonly TranscriptLine[];
  readonly isMuted: boolean;
  readonly canMute: boolean;
}

export interface Snapshot {
  readonly status: WidgetStatus;
  readonly error: CallModalError | null;
  readonly visitorId: string | null;
  readonly isOpen: boolean;
  readonly messages: readonly ChatMessage[];
  readonly call: CallSnapshot;
}

/** The widget's events; every error, whoever raised it, arrives as a `CallModalError`. */
export type ControllerEvents = Omit<WidgetEvents, "error"> & { error: CallModalError };

type Handler<K extends WidgetEventName> = (payload: ControllerEvents[K]) => void;

const IDLE_CALL: CallSnapshot = {
  state: "idle",
  callId: null,
  endReason: null,
  error: null,
  transcript: [],
  isMuted: false,
  canMute: false,
};

export const INITIAL_SNAPSHOT: Snapshot = {
  status: "idle",
  error: null,
  visitorId: null,
  isOpen: false,
  messages: [],
  call: IDLE_CALL,
};

/** The widget is `ready` before its socket is open; voice is asked for again this often, for this long. */
export const VOICE_POLL_MS = 250;
export const VOICE_CONNECT_LIMIT_MS = 10_000;
/** After asking to end an active call, it counts as ended within this time even without the widget's answer. */
export const END_GRACE_MS = 5_000;
const NOT_CONNECTED = "NOT_CONNECTED";

/** Whether the widget has `setMuted`, and with it the `caption` and `mute_change` events; older builds do not. */
function reportsCalls(
  widget: WidgetHandle | null,
): widget is WidgetHandle & Required<Pick<WidgetHandle, "setMuted">> {
  return typeof widget?.setMuted === "function";
}

function toMessage(bubble: WidgetChatBubble): ChatMessage {
  const message: ChatMessage = {
    id: bubble.id ?? bubble.key,
    role: bubble.role,
    text: bubble.text,
    state: bubble.state === "streaming" ? "final" : bubble.state,
  };
  if (bubble.component !== undefined && bubble.component !== null) {
    message.component = bubble.component;
  }
  if (bubble.role === "human") {
    message.agent_name = bubble.agentName ?? null;
  }
  return message;
}

export class WidgetController {
  readonly #options: ControllerOptions;
  readonly #subscribers = new Set<() => void>();
  readonly #handlers = new Map<WidgetEventName, Set<Handler<never>>>();
  #snapshot = INITIAL_SNAPSHOT;
  #userToken: string | undefined;
  #identity: IdentifyData | null = null;
  /** Bumped on release; work started under an older number is abandoned. */
  #generation = 0;
  #loading: Promise<WidgetHandle | null> | null = null;
  #widget: WidgetHandle | null = null;
  /** Whether this controller put the widget on the page (an embed script tag may have been first). */
  #owned = false;
  #offs: (() => void)[] = [];
  /** Number of the current call attempt. */
  #attempt = 0;
  #voiceError: CallModalError | null = null;
  #timer: ReturnType<typeof setTimeout> | null = null;
  /** Fallback for widget builds without `setMuted`: the microphone stream of the current call. */
  #stream: MediaStream | null = null;
  /** Fallback for widget builds without `caption`: stops reading the panel, and the lines read so far. */
  #unwatch: (() => void) | null = null;
  #linesRead = 0;

  constructor(options: ControllerOptions) {
    this.#options = options;
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#subscribers.add(listener);
    return () => {
      this.#subscribers.delete(listener);
    };
  };

  readonly getSnapshot = (): Snapshot => this.#snapshot;

  /** Listen to an event; returns the unsubscribe function. */
  on<K extends WidgetEventName>(event: K, handler: Handler<K>): () => void {
    const set = this.#handlers.get(event) ?? new Set<Handler<never>>();
    this.#handlers.set(event, set);
    set.add(handler);
    return () => {
      set.delete(handler);
    };
  }

  /** Load the script and start the widget (once). Resolves to `null` when that failed; `error` says why. */
  readonly load = (): Promise<WidgetHandle | null> => {
    if (this.#loading !== null) {
      return this.#loading;
    }
    if (this.#widget !== null) {
      return Promise.resolve(this.#widget);
    }
    const generation = this.#generation;
    const loading = this.#start(generation).finally(() => {
      if (this.#loading === loading) {
        this.#loading = null;
      }
    });
    this.#loading = loading;
    return loading;
  };

  /** Take the widget off the page and forget everything about it. */
  release(): void {
    this.#generation += 1;
    this.#attempt += 1;
    this.#loading = null;
    this.#identity = null;
    this.#stopCall();
    // A widget the page keeps must not keep the call.
    this.#widget?.endVoice();
    this.#dropWidget();
    this.#set(INITIAL_SNAPSHOT);
  }

  /** The signed visitor token. A new one re-identifies the visitor; removing it starts an anonymous session. */
  setUserToken(token: string | undefined): void {
    if (token === this.#userToken) {
      return;
    }
    this.#userToken = token;
    if (this.#widget === null) {
      return;
    }
    if (token === undefined) {
      this.release();
      void this.load();
    } else {
      this.#widget.identify({ user_token: token });
    }
  }

  readonly identify = (data: IdentifyData): void => {
    if (this.#snapshot.status === "ready") {
      this.#widget?.identify(data);
    } else {
      this.#identity = { ...this.#identity, ...data };
    }
  };

  readonly setOpen = (open: boolean): void => {
    void this.load().then((widget) => {
      if (open) {
        widget?.open();
      } else {
        widget?.close();
      }
    });
  };

  readonly toggle = (): void => {
    void this.load().then((widget) => {
      widget?.toggle();
    });
  };

  /** Send a chat message; `false` when the widget refused it (the reason is in `error`). */
  readonly sendMessage = async (text: string): Promise<boolean> => {
    const widget = await this.load();
    if (widget === null) {
      return false;
    }
    let refused = false;
    const off = this.on("error", () => {
      refused = true;
    });
    widget.sendMessage(text);
    off();
    this.#syncMessages();
    return !refused;
  };

  readonly startCall = async (): Promise<void> => {
    const { state } = this.#snapshot.call;
    if (state === "connecting" || state === "active" || state === "ending") {
      return;
    }
    this.#attempt += 1;
    const attempt = this.#attempt;
    this.#setCall({ ...IDLE_CALL, state: "connecting" });
    if (!voiceSupported()) {
      this.#failCall(
        this.#report("VOICE_UNSUPPORTED", "This browser cannot run a voice conversation."),
      );
      return;
    }
    const widget = await this.load();
    if (attempt !== this.#attempt) {
      return;
    }
    if (widget === null) {
      this.#failCall(this.#snapshot.error ?? toCallModalError(null));
      return;
    }
    this.#requestVoice(widget, attempt, Date.now() + VOICE_CONNECT_LIMIT_MS);
  };

  readonly endCall = (): void => {
    const { state } = this.#snapshot.call;
    if (state === "connecting") {
      // The widget ends a call that has not started without telling anyone.
      this.#attempt += 1;
      this.#widget?.endVoice();
      this.#finishCall("cancelled");
    } else if (state === "active") {
      this.#setCall({ state: "ending" });
      this.#timer = setTimeout(() => {
        this.#finishCall(null);
      }, END_GRACE_MS);
      this.#widget?.endVoice();
    }
  };

  readonly setMuted = (muted: boolean): void => {
    const { state } = this.#snapshot.call;
    if (state !== "connecting" && state !== "active") {
      return;
    }
    if (reportsCalls(this.#widget)) {
      // Without a voice session yet (its socket is opening) the widget ignores this; `#requestVoice` repeats it.
      this.#widget.setMuted(muted);
    } else if (this.#stream !== null) {
      setTracksMuted(this.#stream, muted);
    } else if (state === "active" && muted) {
      this.#muteUnavailable();
      return;
    }
    this.#setCall({ isMuted: muted });
  };

  async #start(generation: number): Promise<WidgetHandle | null> {
    this.#set({ status: "loading", error: null });
    try {
      assertWidgetKey(this.#options.widgetKey);
      const api = await loadWidgetScript(this.#options);
      if (generation !== this.#generation) {
        return null;
      }
      const widget = this.#init(api);
      await widget.ready;
      if (generation !== this.#generation) {
        return null;
      }
      this.#settle(widget);
      return widget;
    } catch (error) {
      if (generation === this.#generation) {
        const failure = toCallModalError(error);
        const blocked = failure.code === "DOMAIN_NOT_ALLOWED";
        const reported = this.#snapshot.error === failure;
        this.#dropWidget();
        this.#set({ status: blocked ? "blocked" : "failed", error: failure });
        if (!reported) {
          this.#emit("error", failure);
        }
      }
      return null;
    }
  }

  #init(api: WidgetApi): WidgetHandle {
    this.#follow(api);
    const existing = api.currentWidget();
    const options: WidgetInitOptions = { widgetKey: this.#options.widgetKey };
    options.apiBase = this.#apiBase();
    if (this.#userToken !== undefined) {
      options.userToken = this.#userToken;
    }
    if (this.#options.defaultOpen !== undefined) {
      options.open = this.#options.defaultOpen;
    }
    const widget = api.init(options);
    this.#owned = widget !== existing;
    this.#widget = widget;
    return widget;
  }

  #apiBase(): string {
    const { apiBase, scriptUrl } = this.#options;
    if (apiBase !== undefined) {
      return apiBase.replace(/\/+$/, "");
    }
    // Like the embed tag: the API is where the script came from.
    return new URL(scriptUrl ?? "https://api.callmodal.com", document.baseURI).origin;
  }

  /** Take over a widget whose session attempt has finished, or throw what went wrong. */
  #settle(widget: WidgetHandle): void {
    if (widget.status === "blocked") {
      throw new CallModalError(
        "DOMAIN_NOT_ALLOWED",
        "This page's domain is not in the widget's allowed domains.",
      );
    }
    if (widget.status !== "ready") {
      throw this.#snapshot.error ?? toCallModalError(null);
    }
    this.#set({ status: "ready", isOpen: widget.isOpen });
    this.#syncMessages();
    if (this.#identity !== null) {
      widget.identify(this.#identity);
      this.#identity = null;
    }
  }

  #follow(api: WidgetApi): void {
    this.#offs = [
      api.on("ready", (payload) => {
        this.#set({ visitorId: payload.visitor_id });
        this.#emit("ready", payload);
      }),
      api.on("open", () => {
        this.#set({ isOpen: true });
        this.#emit("open", undefined);
      }),
      api.on("close", () => {
        this.#set({ isOpen: false });
        this.#emit("close", undefined);
      }),
      api.on("message", (payload) => {
        this.#syncMessages();
        this.#emit("message", payload);
      }),
      api.on("voice_start", (payload) => {
        this.#callStarted(payload.call_id);
        this.#emit("voice_start", payload);
      }),
      api.on("voice_end", (payload) => {
        this.#finishCall(payload.reason);
        this.#emit("voice_end", payload);
      }),
      api.on("caption", (payload) => {
        const { state, transcript } = this.#snapshot.call;
        if (state === "active" || state === "ending") {
          this.#setCall({ transcript: withLine(transcript, payload) });
        }
        this.#emit("caption", payload);
      }),
      api.on("mute_change", (payload) => {
        const { state } = this.#snapshot.call;
        const ongoing = state === "connecting" || state === "active" || state === "ending";
        // The widget unmutes when its session is over. A start that is tried again must keep the visitor's choice.
        if (ongoing && this.#widget?.voiceState !== "idle") {
          this.#setCall({ isMuted: payload.muted });
        }
        this.#emit("mute_change", payload);
      }),
      api.on("error", (payload) => {
        this.#widgetError(new CallModalError(payload.code, payload.message));
      }),
    ];
  }

  #dropWidget(): void {
    for (const off of this.#offs) {
      off();
    }
    this.#offs = [];
    const widget = this.#widget;
    this.#widget = null;
    // A widget that never became ready would be handed out again by `init`, so it goes in any case.
    if (widget !== null && (this.#owned || widget.status !== "ready")) {
      widget.destroy();
    }
    this.#owned = false;
  }

  #widgetError(error: CallModalError): void {
    if (this.#snapshot.call.state === "connecting") {
      this.#voiceError = error;
      if (error.code === NOT_CONNECTED) {
        return; // asked again until VOICE_CONNECT_LIMIT_MS
      }
      const attempt = this.#attempt;
      // The widget reports a refusal before its voice state changes; a chat error leaves that state alone.
      queueMicrotask(() => {
        const widget = this.#widget;
        if (attempt === this.#attempt && widget?.voiceState === "idle") {
          this.#checkVoice(widget, attempt, 0);
        }
      });
    }
    this.#set({ error });
    this.#syncMessages();
    this.#emit("error", error);
  }

  #requestVoice(widget: WidgetHandle, attempt: number, deadline: number): void {
    this.#voiceError = null;
    if (reportsCalls(widget)) {
      widget.startVoice();
      if (widget.voiceState !== "idle") {
        widget.setMuted(this.#snapshot.call.isMuted);
        this.#setCall({ canMute: true });
      }
    } else if (widget.voiceState === "idle") {
      const requested = captureMicrophone(() => {
        widget.startVoice();
      });
      requested?.then(
        (stream) => {
          if (attempt === this.#attempt) {
            this.#stream = stream;
            setTracksMuted(stream, this.#snapshot.call.isMuted);
            this.#setCall({ canMute: true });
          }
        },
        // The widget reports a refused microphone itself.
        () => undefined,
      );
    }
    this.#checkVoice(widget, attempt, deadline);
  }

  /** While connecting: wait for the widget, ask again while its socket opens, or give up. */
  #checkVoice(widget: WidgetHandle, attempt: number, deadline: number): void {
    this.#clearTimer();
    if (attempt !== this.#attempt || this.#snapshot.call.state !== "connecting") {
      return;
    }
    if (widget.voiceState !== "idle") {
      this.#timer = setTimeout(() => {
        this.#checkVoice(widget, attempt, deadline);
      }, VOICE_POLL_MS);
      return;
    }
    const error = this.#voiceError;
    if (error?.code === NOT_CONNECTED && Date.now() < deadline) {
      this.#timer = setTimeout(() => {
        this.#requestVoice(widget, attempt, deadline);
      }, VOICE_POLL_MS);
      return;
    }
    if (error !== null && error.code !== NOT_CONNECTED) {
      this.#failCall(error);
    } else {
      this.#failCall(
        error === null
          ? this.#report("VOICE_UNAVAILABLE", "The call could not start.")
          : this.#report(error.code, error.message),
      );
    }
  }

  #callStarted(callId: string): void {
    this.#clearTimer();
    const widget = this.#widget;
    const { state, isMuted } = this.#snapshot.call;
    if (state === "connecting") {
      this.#setCall({ state: "active", callId });
      if (isMuted && this.#stream === null && !reportsCalls(widget)) {
        this.#muteUnavailable();
      }
    } else {
      // The visitor used the widget's own voice button.
      this.#stopCall();
      this.#setCall({
        ...IDLE_CALL,
        state: "active",
        callId,
        canMute: reportsCalls(widget),
        isMuted: widget?.isMuted?.() ?? false,
      });
    }
    if (!reportsCalls(widget)) {
      this.#readPanelCaptions(widget);
    }
  }

  /** Fallback for widget builds without `caption`: read the finished lines from the widget's panel. */
  #readPanelCaptions(widget: WidgetHandle | null): void {
    this.#unwatch = watchCaptions(widget?.root ?? null, (lines) => {
      const added = lines.map((line) => {
        this.#linesRead += 1;
        return { ...line, id: `panel:${String(this.#linesRead)}`, final: true };
      });
      this.#setCall({ transcript: [...this.#snapshot.call.transcript, ...added] });
    });
  }

  #finishCall(endReason: string | null): void {
    const { state } = this.#snapshot.call;
    if (state === "connecting" || state === "active" || state === "ending") {
      this.#stopCall();
      this.#setCall({ state: "ended", endReason, isMuted: false, canMute: false });
    }
  }

  #failCall(error: CallModalError): void {
    this.#attempt += 1;
    this.#stopCall();
    this.#setCall({ state: "error", error, isMuted: false, canMute: false });
  }

  #muteUnavailable(): void {
    const error = this.#report(
      "MUTE_UNAVAILABLE",
      "This version of the widget cannot mute a call started with its own voice button.",
    );
    this.#setCall({ error, isMuted: false });
  }

  #stopCall(): void {
    this.#clearTimer();
    this.#unwatch?.();
    this.#unwatch = null;
    this.#stream = null;
    this.#voiceError = null;
  }

  #clearTimer(): void {
    if (this.#timer !== null) {
      clearTimeout(this.#timer);
      this.#timer = null;
    }
  }

  /** An error found here rather than by the widget: recorded, announced, and returned. */
  #report(code: string, message: string): CallModalError {
    const error = new CallModalError(code, message);
    this.#set({ error });
    this.#emit("error", error);
    return error;
  }

  /** Read the widget's own transcript, which also holds history and the visitor's unsent messages. */
  #syncMessages(): void {
    const bubbles = this.#widget?.chat.messages ?? [];
    this.#set({
      messages: bubbles.filter((bubble) => bubble.state !== "streaming").map(toMessage),
    });
  }

  #setCall(change: Partial<CallSnapshot>): void {
    this.#set({ call: { ...this.#snapshot.call, ...change } });
  }

  #set(change: Partial<Snapshot>): void {
    this.#snapshot = { ...this.#snapshot, ...change };
    for (const listener of [...this.#subscribers]) {
      listener();
    }
  }

  #emit<K extends WidgetEventName>(event: K, payload: ControllerEvents[K]): void {
    for (const handler of [...(this.#handlers.get(event) ?? [])]) {
      try {
        (handler as Handler<K>)(payload);
      } catch (error) {
        // The page sees its handler's error without it breaking the widget or the other handlers.
        setTimeout(() => {
          throw error;
        }, 0);
      }
    }
  }
}
