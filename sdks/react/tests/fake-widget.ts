/**
 * A stand-in for `window.CallModalWidget` that behaves like the real widget where this package depends on it: one widget
 * per page, events that outlive it, `ready` before the socket is open, synchronous `getUserMedia` in `startVoice`,
 * captions drawn in an open shadow root and sent as `caption` events, and `setMuted` with `mute_change`. With
 * `page.older` it is a build from before `caption`, `setMuted` and `mute_change`.
 */
import { vi } from "vitest";

import type {
  IdentifyData,
  WidgetApi,
  WidgetChatBubble,
  WidgetEventName,
  WidgetEvents,
  WidgetHandle,
  WidgetInitOptions,
} from "../src/index.js";

type AnyHandler = (payload: never) => void;

export class FakeTrack {
  enabled = true;
}

export class FakeWidget implements WidgetHandle {
  readonly widgetKey: string;
  readonly ready: Promise<void>;
  readonly root: ShadowRoot;
  readonly captions: HTMLOListElement;
  readonly identified: IdentifyData[] = [];
  status: WidgetHandle["status"] = "starting";
  voiceState: WidgetHandle["voiceState"] = "idle";
  isOpen = false;
  connected = true;
  muted = false;
  readonly setMuted?: (muted: boolean) => void;
  readonly isMuted?: () => boolean;
  chat: { messages: WidgetChatBubble[] } = { messages: [] };

  constructor(
    readonly page: FakePage,
    readonly options: WidgetInitOptions,
  ) {
    this.widgetKey = options.widgetKey;
    this.root = document.createElement("div").attachShadow({ mode: "open" });
    this.captions = document.createElement("ol");
    this.captions.setAttribute("aria-label", "Live captions");
    this.root.append(this.captions);
    this.connected = page.connectOnReady;
    if (!page.older) {
      this.isMuted = () => this.muted;
      this.setMuted = (muted) => {
        if (this.voiceState === "starting" || this.voiceState === "running") {
          this.#mute(muted);
        }
      };
    }
    this.ready = Promise.resolve().then(() => {
      if (this.status === "destroyed") {
        return;
      }
      this.status = page.outcome;
      if (page.outcome === "failed") {
        page.emit("error", { code: "SESSION_FAILED", message: "No session." });
      } else if (page.outcome === "ready") {
        this.chat.messages = [...page.history];
        this.isOpen = options.open ?? false;
        page.emit("ready", { visitor_id: "vis_1" });
      }
    });
  }

  open(): void {
    this.isOpen = true;
    this.page.emit("open", undefined);
  }

  close(): void {
    this.isOpen = false;
    this.page.emit("close", undefined);
  }

  toggle(): void {
    if (this.isOpen) {
      this.close();
    } else {
      this.open();
    }
  }

  sendMessage(text: string): void {
    if (text.trim() === "") {
      this.page.emit("error", {
        code: "INVALID_INPUT",
        message: "text must be 1-2000 characters.",
      });
      return;
    }
    const key = `local-${String(this.chat.messages.length)}`;
    this.chat.messages = [
      ...this.chat.messages,
      { key, id: null, role: "user", text, state: "pending" },
    ];
  }

  startVoice(): void {
    if (!this.connected) {
      this.page.emit("error", { code: "NOT_CONNECTED", message: "Not connected." });
      return;
    }
    if (this.voiceState !== "idle") {
      return;
    }
    this.voiceState = "starting";
    navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => {
      this.#idle();
      this.page.emit("error", {
        code: "MICROPHONE_DENIED",
        message: "Microphone access is needed.",
      });
    });
  }

  /** The server accepted the call. */
  answer(callId = "call_1"): void {
    this.voiceState = "running";
    this.page.emit("voice_start", { call_id: callId });
  }

  /** The server ended the call. */
  hangUp(reason: string, callId = "call_1"): void {
    this.#idle();
    this.captions.replaceChildren();
    this.page.emit("voice_end", { call_id: callId, reason });
  }

  endVoice(): void {
    if (this.voiceState === "running") {
      this.voiceState = "ending";
    } else {
      this.#idle();
    }
  }

  /** The voice session is over, and its mute with it. */
  #idle(): void {
    this.voiceState = "idle";
    this.#mute(false);
  }

  #mute(muted: boolean): void {
    if (muted !== this.muted) {
      this.muted = muted;
      this.page.emit("mute_change", { muted });
    }
  }

  /** The server lost the socket while the call was starting. */
  dropStart(): void {
    this.connected = false;
    this.#idle();
    this.page.emit("error", { code: "NOT_CONNECTED", message: "Not connected." });
  }

  /** Report a caption to the page. */
  say(id: string, role: "user" | "assistant", text: string, final = true): void {
    this.page.emit("caption", { id, role, text, final });
  }

  /** Draw these captions, as the widget redraws its whole list for every line. */
  caption(...lines: [role: "user" | "assistant", text: string][]): void {
    this.captions.replaceChildren(
      ...lines.map(([role, text]) => {
        const item = document.createElement("li");
        item.className = `caption ${role}`;
        const who = document.createElement("span");
        who.className = "caption-who";
        who.textContent = role === "user" ? "You: " : "Agent: ";
        const body = document.createElement("span");
        body.className = "caption-text";
        body.textContent = text;
        item.append(who, body);
        return item;
      }),
    );
  }

  identify(data: IdentifyData): void {
    this.identified.push(data);
  }

  destroy(): void {
    this.status = "destroyed";
  }
}

export class FakePage implements WidgetApi {
  outcome: "ready" | "blocked" | "failed" = "ready";
  connectOnReady = true;
  /** A widget build without `caption`, `setMuted` and `mute_change`. */
  older = false;
  history: WidgetChatBubble[] = [];
  readonly widgets: FakeWidget[] = [];
  readonly track = new FakeTrack();
  readonly getUserMedia = vi.fn(() =>
    Promise.resolve({ getAudioTracks: () => [this.track] } as unknown as MediaStream),
  );
  readonly #handlers = new Map<WidgetEventName, Set<AnyHandler>>();

  init(options: WidgetInitOptions): WidgetHandle {
    const current = this.currentWidget();
    if (current?.widgetKey === options.widgetKey) {
      return current;
    }
    current?.destroy();
    const widget = new FakeWidget(this, options);
    this.widgets.push(widget);
    return widget;
  }

  currentWidget(): WidgetHandle | null {
    const last = this.widgets.at(-1);
    return last === undefined || last.status === "destroyed" ? null : last;
  }

  on<K extends WidgetEventName>(event: K, handler: (payload: WidgetEvents[K]) => void): () => void {
    const set = this.#handlers.get(event) ?? new Set<AnyHandler>();
    this.#handlers.set(event, set);
    set.add(handler);
    return () => {
      set.delete(handler);
    };
  }

  emit<K extends WidgetEventName>(event: K, payload: WidgetEvents[K]): void {
    for (const handler of [...(this.#handlers.get(event) ?? [])]) {
      (handler as (value: WidgetEvents[K]) => void)(payload);
    }
  }

  get listeners(): number {
    return [...this.#handlers.values()].reduce((total, set) => total + set.size, 0);
  }

  /** The widget on the page; fails the test when there is none. */
  get widget(): FakeWidget {
    const widget = this.widgets.at(-1);
    if (widget === undefined) {
      throw new Error("no widget was started");
    }
    return widget;
  }
}

/** Put a page with the widget API and a microphone in place; undone by `uninstallPage`. */
export function installPage(options: { script?: boolean } = {}): FakePage {
  const page = new FakePage();
  if (options.script !== true) {
    publishApi(page);
  }
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: page.getUserMedia },
  });
  vi.stubGlobal("AudioWorkletNode", vi.fn());
  return page;
}

export function publishApi(page: FakePage): void {
  Object.defineProperty(window, "CallModalWidget", { configurable: true, value: page });
}

export function uninstallPage(): void {
  Reflect.deleteProperty(window, "CallModalWidget");
  Reflect.deleteProperty(navigator, "mediaDevices");
  vi.unstubAllGlobals();
  for (const script of document.querySelectorAll("script")) {
    script.remove();
  }
}
