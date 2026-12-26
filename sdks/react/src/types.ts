/**
 * The part of the web widget's public API (`window.CallModalWidget`, specs/22 §4) this package drives. The widget
 * script is loaded at run time, so its API is described here instead of imported.
 */

export type MessageRole = "user" | "assistant" | "human";

/** A finished chat message, as the widget's `message` event reports it. */
export interface WidgetMessage {
  id: string;
  /** `user`: the visitor; `assistant`: the agent; `human`: a team member who stepped in. */
  role: MessageRole;
  text: string;
  /** The custom component an `assistant` message carries, if any. */
  component?: unknown;
  /** The name of the team member of a `human` message, if known. */
  agent_name?: string | null;
}

/** A line of a voice conversation, as the widget's `caption` event reports it. */
export interface TranscriptLine {
  /** Unique on the page. A later text of the same line has the same `id` and replaces the earlier one. */
  id: string;
  role: "user" | "assistant";
  text: string;
  /** `false` while the speaker is still being transcribed. */
  final: boolean;
}

export interface WidgetEvents {
  ready: { visitor_id: string };
  open: undefined;
  close: undefined;
  message: WidgetMessage;
  voice_start: { call_id: string };
  voice_end: { call_id: string; reason: string };
  /** Not sent by widget builds without `setMuted`. */
  caption: TranscriptLine;
  /** Not sent by widget builds without `setMuted`. */
  mute_change: { muted: boolean };
  error: { code: string; message: string };
}

export type WidgetEventName = keyof WidgetEvents;

/** What you know about the visitor. Only a signed `user_token` proves an identity (specs/22 §5.3). */
export interface IdentifyData {
  name?: string;
  email?: string;
  phone?: string;
  external_id?: string;
  /** A JWT your server signed with the widget's identity secret. */
  user_token?: string;
}

export interface WidgetInitOptions {
  widgetKey: string;
  userToken?: string;
  open?: boolean;
  apiBase?: string;
}

/** A bubble of the widget's own transcript (`handle.chat.messages`). */
export interface WidgetChatBubble {
  readonly key: string;
  readonly id: string | null;
  readonly role: MessageRole;
  readonly text: string;
  readonly state: "pending" | "sent" | "failed" | "streaming" | "final";
  readonly agentName?: string | null;
  readonly component?: unknown;
}

export interface WidgetHandle {
  readonly widgetKey: string;
  readonly status: "starting" | "ready" | "blocked" | "failed" | "destroyed";
  readonly ready: Promise<void>;
  readonly root: ShadowRoot | null;
  readonly isOpen: boolean;
  readonly chat: { readonly messages: readonly WidgetChatBubble[] };
  readonly voiceState: "idle" | "starting" | "running" | "ending";
  open(): void;
  close(): void;
  toggle(): void;
  sendMessage(text: string): void;
  startVoice(): void;
  endVoice(): void;
  /** Missing in older widget builds, which have no `caption` and `mute_change` events either. */
  setMuted?(muted: boolean): void;
  isMuted?(): boolean;
  identify(data: IdentifyData): void;
  destroy(): void;
}

export interface WidgetApi {
  init(options: WidgetInitOptions): WidgetHandle;
  currentWidget(): WidgetHandle | null;
  on<K extends WidgetEventName>(event: K, handler: (payload: WidgetEvents[K]) => void): () => void;
}

/**
 * - `idle`: nothing was loaded yet (`load="lazy"`, or the server render).
 * - `loading`: the script and the visitor session are on their way.
 * - `ready`: the widget is on the page.
 * - `blocked`: this page's domain is not in the widget's `allowed_domains`.
 * - `failed`: the script or the session could not be loaded; see `error`, and `load()` to try again.
 */
export type WidgetStatus = "idle" | "loading" | "ready" | "blocked" | "failed";

/**
 * `idle` → `connecting` → `active` → `ending` → `ended`, or `connecting` → `error`. A call can be started again from
 * `idle`, `ended` and `error`.
 */
export type CallState = "idle" | "connecting" | "active" | "ending" | "ended" | "error";

/** A message of `useCallModalChat`, including the visitor's messages that are still being sent. */
export interface ChatMessage extends WidgetMessage {
  state: "pending" | "sent" | "failed" | "final";
}
