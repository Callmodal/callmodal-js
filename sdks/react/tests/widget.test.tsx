import { act, cleanup, render, renderHook } from "@testing-library/react";
import { StrictMode, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CallModalProvider,
  CallModalWidget,
  useCallModal,
  useCallModalChat,
  type CallModalError,
} from "../src/index.js";
import { installPage, uninstallPage, type FakePage } from "./fake-widget.js";

let page: FakePage;

beforeEach(() => {
  page = installPage();
});

afterEach(() => {
  cleanup();
  uninstallPage();
});

async function settle(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  });
}

function eager({ children }: { children: ReactNode }): ReactNode {
  return <CallModalProvider widgetKey="wgt_demo">{children}</CallModalProvider>;
}

function lazy({ children }: { children: ReactNode }): ReactNode {
  return (
    <CallModalProvider widgetKey="wgt_demo" load="lazy">
      {children}
    </CallModalProvider>
  );
}

describe("CallModalProvider", () => {
  it("starts the widget and takes it off the page again", async () => {
    const { result, unmount } = renderHook(() => useCallModal(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <CallModalProvider
          widgetKey="wgt_demo"
          userToken="jwt_1"
          defaultOpen
          apiBase="https://api.acme.test/"
        >
          {children}
        </CallModalProvider>
      ),
    });
    expect(result.current.status).toBe("loading");
    await settle();
    expect(result.current).toMatchObject({ status: "ready", visitorId: "vis_1", isOpen: true });
    expect(page.widget.options).toEqual({
      widgetKey: "wgt_demo",
      apiBase: "https://api.acme.test",
      userToken: "jwt_1",
      open: true,
    });
    unmount();
    expect(page.widget.status).toBe("destroyed");
    expect(page.listeners).toBe(0);
  });

  it("survives strict mode's double mount", async () => {
    const { result } = renderHook(() => useCallModal(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <StrictMode>{eager({ children })}</StrictMode>
      ),
    });
    await settle();
    expect(result.current.status).toBe("ready");
    expect(page.widgets.filter((widget) => widget.status === "ready")).toHaveLength(1);
    expect(page.listeners).toBe(9);
  });

  it("waits with load=lazy", async () => {
    const { result } = renderHook(() => useCallModal(), { wrapper: lazy });
    await settle();
    expect(result.current.status).toBe("idle");
    expect(page.widgets).toHaveLength(0);
    await act(() => result.current.load());
    expect(result.current.status).toBe("ready");
    expect(page.widget.options.apiBase).toBe("https://api.callmodal.com");
  });

  it("leaves a widget the page started itself in place", async () => {
    const own = page.init({ widgetKey: "wgt_demo" });
    await own.ready;
    const { result, unmount } = renderHook(() => useCallModal(), { wrapper: eager });
    await settle();
    expect(result.current.status).toBe("ready");
    act(() => {
      page.widget.answer();
    });
    unmount();
    expect(own.status).toBe("ready");
    expect(own.voiceState).toBe("ending");
  });

  it("refuses an API key without loading anything", async () => {
    const onError = vi.fn<(error: CallModalError) => void>();
    const { result } = renderHook(() => useCallModal(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <CallModalProvider widgetKey="cm_live_secret" onError={onError}>
          {children}
        </CallModalProvider>
      ),
    });
    await settle();
    expect(result.current.status).toBe("failed");
    expect(result.current.error?.code).toBe("SECRET_KEY_IN_BROWSER");
    expect(result.current.error?.message).not.toContain("secret_");
    expect(onError).toHaveBeenCalledTimes(1);
    expect(page.widgets).toHaveLength(0);
  });

  it("refuses a malformed widget key", async () => {
    const { result } = renderHook(() => useCallModal(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <CallModalProvider widgetKey="wgt_">{children}</CallModalProvider>
      ),
    });
    await settle();
    expect(result.current.error?.code).toBe("INVALID_WIDGET_KEY");
  });

  it("reports a domain that is not allowed", async () => {
    page.outcome = "blocked";
    const { result } = renderHook(() => useCallModal(), { wrapper: eager });
    await settle();
    expect(result.current.status).toBe("blocked");
    expect(result.current.error?.code).toBe("DOMAIN_NOT_ALLOWED");
  });

  it("can try again after a failed session", async () => {
    page.outcome = "failed";
    const onError = vi.fn<(error: CallModalError) => void>();
    const { result } = renderHook(() => useCallModal(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <CallModalProvider widgetKey="wgt_demo" onError={onError}>
          {children}
        </CallModalProvider>
      ),
    });
    await settle();
    expect(result.current.status).toBe("failed");
    expect(onError).toHaveBeenCalledTimes(1);
    page.outcome = "ready";
    await act(() => result.current.load());
    expect(result.current).toMatchObject({ status: "ready", error: null });
  });

  it("follows the signed visitor token", async () => {
    function App({ token }: { token?: string }): ReactNode {
      return (
        <CallModalProvider widgetKey="wgt_demo" userToken={token}>
          <CallModalWidget />
        </CallModalProvider>
      );
    }
    const { rerender } = render(<App token="jwt_1" />);
    await settle();
    rerender(<App token="jwt_2" />);
    expect(page.widget.identified).toEqual([{ user_token: "jwt_2" }]);
    rerender(<App />);
    await settle();
    expect(page.widgets).toHaveLength(2);
    expect(page.widget.options.userToken).toBeUndefined();
  });

  it("keeps identify data until the widget is ready", async () => {
    const { result } = renderHook(() => useCallModal(), { wrapper: eager });
    act(() => {
      result.current.identify({ name: "Ana" });
      result.current.identify({ email: "ana@acme.test" });
    });
    await settle();
    expect(page.widget.identified).toEqual([{ name: "Ana", email: "ana@acme.test" }]);
    act(() => {
      result.current.identify({ phone: "+14155550123" });
    });
    expect(page.widget.identified).toHaveLength(2);
  });

  it("opens, closes and toggles the panel", async () => {
    const { result } = renderHook(() => useCallModal(), { wrapper: lazy });
    act(() => {
      result.current.open();
    });
    await settle();
    expect(result.current.isOpen).toBe(true);
    act(() => {
      result.current.toggle();
    });
    await settle();
    expect(result.current.isOpen).toBe(false);
    act(() => {
      result.current.close();
    });
    await settle();
    expect(result.current.isOpen).toBe(false);
  });

  it("asks for a provider", () => {
    expect(() => renderHook(() => useCallModal())).toThrow("inside <CallModalProvider>");
    expect(() => render(<CallModalWidget />)).toThrow("widgetKey");
  });
});

describe("CallModalWidget", () => {
  it("brings its own provider and reports events", async () => {
    const seen: string[] = [];
    const { container, rerender, unmount } = render(
      <CallModalWidget
        widgetKey="wgt_demo"
        onReady={(event) => seen.push(event.visitor_id)}
        onOpen={() => seen.push("open")}
        onClose={() => seen.push("close")}
        onMessage={(message) => seen.push(message.text)}
        onVoiceStart={(event) => seen.push(event.call_id)}
        onVoiceEnd={(event) => seen.push(event.reason)}
        onError={(error) => seen.push(error.code)}
      />,
    );
    await settle();
    expect(container.innerHTML).toBe("");
    act(() => {
      page.widget.open();
      page.emit("message", { id: "m1", role: "assistant", text: "Hello" });
      page.widget.answer();
      page.widget.hangUp("agent_hangup");
      page.emit("error", { code: "MODEL_ERROR", message: "Try again." });
      page.widget.close();
    });
    expect(seen).toEqual([
      "vis_1",
      "open",
      "Hello",
      "call_1",
      "agent_hangup",
      "MODEL_ERROR",
      "close",
    ]);
    rerender(<CallModalWidget widgetKey="wgt_demo" open />);
    await settle();
    expect(page.widget.isOpen).toBe(true);
    expect(page.widgets).toHaveLength(1);
    unmount();
    expect(page.widget.status).toBe("destroyed");
  });

  it("isolates a handler that throws", async () => {
    vi.useFakeTimers();
    try {
      const onOpen = vi.fn();
      render(
        <CallModalProvider widgetKey="wgt_demo">
          <CallModalWidget
            onOpen={() => {
              throw new Error("page bug");
            }}
          />
          <CallModalWidget onOpen={onOpen} />
        </CallModalProvider>,
      );
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      act(() => {
        page.widget.open();
      });
      expect(onOpen).toHaveBeenCalledTimes(1);
      expect(() => vi.runAllTimers()).toThrow("page bug");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("useCallModalChat", () => {
  it("shows history, pending messages and replies", async () => {
    page.history = [
      {
        key: "greeting",
        id: null,
        role: "assistant",
        text: "Hi!",
        state: "final",
        component: null,
      },
      { key: "h1", id: "m0", role: "human", text: "Sam here", state: "final", agentName: "Sam" },
    ];
    const { result } = renderHook(() => useCallModalChat(), { wrapper: eager });
    await settle();
    expect(result.current.messages).toEqual([
      { id: "greeting", role: "assistant", text: "Hi!", state: "final" },
      { id: "m0", role: "human", text: "Sam here", state: "final", agent_name: "Sam" },
    ]);
    let sent = false;
    await act(async () => {
      sent = await result.current.sendMessage("Opening hours?");
    });
    expect(sent).toBe(true);
    expect(result.current.messages.at(-1)).toMatchObject({
      text: "Opening hours?",
      state: "pending",
    });
    act(() => {
      const { widget } = page;
      widget.chat.messages = [
        ...widget.chat.messages.slice(0, -1),
        { key: "local-2", id: "m1", role: "user", text: "Opening hours?", state: "sent" },
        { key: "m2", id: "m2", role: "assistant", text: "We", state: "streaming" },
      ];
      page.emit("message", { id: "m1", role: "user", text: "Opening hours?" });
    });
    expect(result.current.messages.at(-1)).toMatchObject({ id: "m1", state: "sent" });
    act(() => {
      const { widget } = page;
      const card = { component: "hours", props: {} };
      widget.chat.messages = [
        ...widget.chat.messages.slice(0, -1),
        { key: "m2", id: "m2", role: "assistant", text: "9 to 5", state: "final", component: card },
      ];
      page.emit("message", { id: "m2", role: "assistant", text: "9 to 5", component: card });
    });
    expect(result.current.messages.at(-1)).toMatchObject({
      id: "m2",
      text: "9 to 5",
      component: { component: "hours" },
    });
  });

  it("says when a message was refused", async () => {
    const { result } = renderHook(() => useCallModalChat(), { wrapper: eager });
    let sent = true;
    await act(async () => {
      sent = await result.current.sendMessage("  ");
    });
    expect(sent).toBe(false);
    expect(result.current.error?.code).toBe("INVALID_INPUT");
  });

  it("does not send when the widget cannot start", async () => {
    page.outcome = "blocked";
    const { result } = renderHook(() => useCallModalChat(), { wrapper: lazy });
    let sent = true;
    await act(async () => {
      sent = await result.current.sendMessage("Hi");
    });
    expect(sent).toBe(false);
  });
});
