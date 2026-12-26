import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CallModalProvider, useCallModalCall, type CallModalError } from "../src/index.js";
import { installPage, uninstallPage, type FakePage } from "./fake-widget.js";

let page: FakePage;
const onError = vi.fn<(error: CallModalError) => void>();

function wrapper({ children }: { children: ReactNode }): ReactNode {
  return (
    <CallModalProvider widgetKey="wgt_demo" onError={onError}>
      {children}
    </CallModalProvider>
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  onError.mockReset();
  page = installPage();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  uninstallPage();
});

function renderCall() {
  return renderHook(() => useCallModalCall(), { wrapper });
}

async function settle(ms = 0): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function startCall(result: { current: ReturnType<typeof useCallModalCall> }): Promise<void> {
  await act(async () => {
    await result.current.start();
  });
}

async function activeCall() {
  const view = renderCall();
  await startCall(view.result);
  act(() => {
    page.widget.answer();
  });
  return view;
}

describe("useCallModalCall", () => {
  it("runs a call from connecting to ended", async () => {
    const { result } = renderCall();
    expect(result.current.state).toBe("idle");
    await startCall(result);
    expect(result.current.state).toBe("connecting");
    await settle(600);
    expect(result.current.state).toBe("connecting");
    act(() => {
      page.widget.answer("call_7");
    });
    expect(result.current).toMatchObject({ state: "active", callId: "call_7", error: null });
    act(() => {
      result.current.end();
    });
    expect(result.current.state).toBe("ending");
    act(() => {
      page.widget.hangUp("user_hangup", "call_7");
    });
    expect(result.current).toMatchObject({
      state: "ended",
      callId: "call_7",
      endReason: "user_hangup",
    });
    await settle(6_000);
    expect(result.current.endReason).toBe("user_hangup");
    expect(onError).not.toHaveBeenCalled();
  });

  it("follows the widget's captions, replacing interim texts", async () => {
    const { result } = await activeCall();
    const { widget } = page;
    act(() => {
      widget.say("call_1:1", "user", "What are", false);
    });
    expect(result.current.transcript).toEqual([
      { id: "call_1:1", role: "user", text: "What are", final: false },
    ]);
    act(() => {
      widget.say("call_1:2", "assistant", "Sorry?");
      widget.say("call_1:1", "user", "What are your hours?");
      // The panel shows the same lines; they are not read twice.
      widget.caption(["assistant", "Sorry?"], ["user", "What are your hours?"]);
    });
    await settle();
    const spoken = [
      { id: "call_1:1", role: "user", text: "What are your hours?", final: true },
      { id: "call_1:2", role: "assistant", text: "Sorry?", final: true },
    ];
    expect(result.current.transcript).toEqual(spoken);
    act(() => {
      result.current.end();
      widget.say("call_1:3", "assistant", "Bye.");
      widget.hangUp("user_hangup");
      widget.say("call_1:4", "assistant", "Too late.");
    });
    expect(result.current.transcript.map((line) => line.text)).toEqual([
      "What are your hours?",
      "Sorry?",
      "Bye.",
    ]);
    await startCall(result);
    expect(result.current.transcript).toEqual([]);
  });

  it("mutes through the widget and leaves getUserMedia alone", async () => {
    const wrapped = vi.spyOn(Reflect, "defineProperty");
    const { result } = renderCall();
    act(() => {
      result.current.mute();
    });
    expect(result.current.isMuted).toBe(false);
    await startCall(result);
    expect(result.current.canMute).toBe(true);
    act(() => {
      page.widget.answer();
      result.current.toggleMute();
    });
    expect(result.current.isMuted).toBe(true);
    expect(page.widget.muted).toBe(true);
    act(() => {
      result.current.unmute();
    });
    expect(page.widget.muted).toBe(false);
    act(() => {
      // The page's own code can use the widget's API too.
      page.widget.setMuted?.(true);
    });
    expect(result.current.isMuted).toBe(true);
    act(() => {
      page.widget.hangUp("agent_hangup");
    });
    expect(result.current).toMatchObject({ state: "ended", isMuted: false, canMute: false });
    expect(page.track.enabled).toBe(true);
    expect(wrapped).not.toHaveBeenCalledWith(
      navigator.mediaDevices,
      "getUserMedia",
      expect.anything(),
    );
    wrapped.mockRestore();
  });

  it("keeps a mute asked for while the socket opens, also when a start is tried again", async () => {
    page.connectOnReady = false;
    const { result } = renderCall();
    await startCall(result);
    expect(result.current.canMute).toBe(false);
    act(() => {
      result.current.mute();
    });
    page.widget.connected = true;
    await settle(300);
    expect(page.widget.muted).toBe(true);
    act(() => {
      page.widget.dropStart();
    });
    expect(page.widget.muted).toBe(false);
    expect(result.current).toMatchObject({ state: "connecting", isMuted: true });
    page.widget.connected = true;
    await settle(600);
    expect(page.widget.muted).toBe(true);
  });

  it("follows and mutes a call the visitor started in the panel", async () => {
    const { result } = renderCall();
    await settle();
    act(() => {
      page.widget.startVoice();
      page.widget.setMuted?.(true);
    });
    expect(result.current).toMatchObject({ state: "idle", isMuted: false });
    act(() => {
      page.widget.answer("call_panel");
    });
    expect(result.current).toMatchObject({
      state: "active",
      callId: "call_panel",
      canMute: true,
      isMuted: true,
    });
    act(() => {
      result.current.unmute();
    });
    expect(page.widget.muted).toBe(false);
    expect(result.current).toMatchObject({ isMuted: false, error: null });
  });

  it("asks again until the widget's socket is open", async () => {
    page.connectOnReady = false;
    const { result } = renderCall();
    await startCall(result);
    expect(result.current.state).toBe("connecting");
    await settle(1_000);
    page.widget.connected = true;
    await settle(300);
    expect(page.widget.voiceState).toBe("starting");
    expect(onError).not.toHaveBeenCalled();
  });

  it("gives up when the socket never opens", async () => {
    page.connectOnReady = false;
    const { result } = renderCall();
    await startCall(result);
    await settle(11_000);
    expect(result.current.state).toBe("error");
    expect(result.current.error?.code).toBe("NOT_CONNECTED");
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("reports a refused microphone and can start again", async () => {
    page.getUserMedia.mockRejectedValueOnce(new Error("denied"));
    const { result } = renderCall();
    await startCall(result);
    await settle();
    expect(result.current.state).toBe("error");
    expect(result.current.error?.code).toBe("MICROPHONE_DENIED");
    expect(onError).toHaveBeenCalledTimes(1);
    await startCall(result);
    expect(result.current).toMatchObject({ state: "connecting", error: null });
  });

  it("keeps connecting through a chat error", async () => {
    const { result } = renderCall();
    await startCall(result);
    act(() => {
      page.emit("error", { code: "WIDGET_RATE_LIMITED", message: "Slow down." });
    });
    await settle(500);
    expect(result.current.state).toBe("connecting");
  });

  it("notices a start the widget dropped silently", async () => {
    const { result } = renderCall();
    await startCall(result);
    page.widget.voiceState = "idle";
    await settle(300);
    expect(result.current.error?.code).toBe("VOICE_UNAVAILABLE");
  });

  it("cancels a call that is still connecting", async () => {
    const { result } = renderCall();
    await startCall(result);
    act(() => {
      result.current.end();
    });
    expect(result.current).toMatchObject({ state: "ended", endReason: "cancelled" });
    expect(page.widget.voiceState).toBe("idle");
  });

  it("never opens the microphone for a call cancelled while loading", async () => {
    const { result } = renderCall();
    await act(async () => {
      const started = result.current.start();
      result.current.end();
      await started;
    });
    expect(result.current.state).toBe("ended");
    expect(page.getUserMedia).not.toHaveBeenCalled();
  });

  it("counts a call as ended when the widget does not confirm", async () => {
    const { result } = await activeCall();
    act(() => {
      result.current.end();
    });
    await settle(5_000);
    expect(result.current).toMatchObject({ state: "ended", endReason: null });
  });

  it("refuses browsers without voice support", async () => {
    vi.stubGlobal("AudioWorkletNode", undefined);
    const { result } = renderCall();
    await startCall(result);
    expect(result.current.error?.code).toBe("VOICE_UNSUPPORTED");
  });

  it("passes on what kept the widget from loading", async () => {
    page.outcome = "failed";
    const { result } = renderCall();
    await startCall(result);
    expect(result.current.state).toBe("error");
    expect(result.current.error?.code).toBe("SESSION_FAILED");
  });

  it("ignores a second start", async () => {
    const { result } = await activeCall();
    await startCall(result);
    expect(result.current.state).toBe("active");
    expect(page.getUserMedia).toHaveBeenCalledTimes(1);
  });
});

describe("useCallModalCall with a widget build from before caption and setMuted", () => {
  beforeEach(() => {
    page.older = true;
  });

  it("collects the live transcript from the widget's captions", async () => {
    const { result } = await activeCall();
    page.widget.caption(["assistant", "Hello!"]);
    await settle();
    page.widget.caption(["assistant", "Hello!"], ["user", "Hi"]);
    await settle();
    page.widget.caption(["user", "Hi"], ["assistant", "How can I help?"]);
    await settle();
    const spoken = [
      { id: "panel:1", role: "assistant", text: "Hello!", final: true },
      { id: "panel:2", role: "user", text: "Hi", final: true },
      { id: "panel:3", role: "assistant", text: "How can I help?", final: true },
    ];
    expect(result.current.transcript).toEqual(spoken);
    act(() => {
      page.widget.hangUp("agent_hangup");
    });
    await settle();
    expect(result.current.transcript).toEqual(spoken);
    await startCall(result);
    expect(result.current.transcript).toEqual([]);
  });

  it("works without a captions list", async () => {
    const { result } = renderCall();
    await startCall(result);
    page.widget.captions.remove();
    act(() => {
      page.widget.answer();
    });
    expect(result.current).toMatchObject({ state: "active", transcript: [] });
  });

  it("mutes the microphone the widget opened", async () => {
    const { result } = renderCall();
    act(() => {
      result.current.mute();
    });
    expect(result.current.isMuted).toBe(false);
    await startCall(result);
    await settle();
    expect(result.current.canMute).toBe(true);
    // The page's getUserMedia is left as it was.
    expect(Reflect.get(navigator.mediaDevices, "getUserMedia")).toBe(page.getUserMedia);
    act(() => {
      page.widget.answer();
      result.current.toggleMute();
    });
    expect(result.current.isMuted).toBe(true);
    expect(page.track.enabled).toBe(false);
    act(() => {
      result.current.unmute();
    });
    expect(result.current.isMuted).toBe(false);
    expect(page.track.enabled).toBe(true);
  });

  it("applies a mute asked for before the microphone opened", async () => {
    let allow: (stream: MediaStream) => void = () => undefined;
    page.getUserMedia.mockReturnValueOnce(
      new Promise<MediaStream>((resolve) => {
        allow = resolve;
      }),
    );
    const { result } = renderCall();
    await startCall(result);
    act(() => {
      result.current.mute();
    });
    allow({ getAudioTracks: () => [page.track] } as unknown as MediaStream);
    await settle();
    expect(page.track.enabled).toBe(false);
    expect(result.current.isMuted).toBe(true);
  });

  it("follows a call the visitor started in the panel, and says it cannot mute it", async () => {
    const { result } = renderCall();
    await settle();
    act(() => {
      page.widget.answer("call_panel");
    });
    expect(result.current).toMatchObject({
      state: "active",
      callId: "call_panel",
      canMute: false,
    });
    act(() => {
      result.current.mute();
    });
    expect(result.current.isMuted).toBe(false);
    expect(result.current.error?.code).toBe("MUTE_UNAVAILABLE");
    expect(result.current.state).toBe("active");
  });
});
