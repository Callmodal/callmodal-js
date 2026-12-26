import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { loadWidgetScript } from "../src/index.js";
import { installPage, publishApi, uninstallPage, type FakePage } from "./fake-widget.js";

let page: FakePage;

beforeEach(() => {
  page = installPage({ script: true });
});

afterEach(() => {
  vi.useRealTimers();
  uninstallPage();
});

function script(): HTMLScriptElement {
  const element = document.querySelector("script");
  if (element === null) {
    throw new Error("no script tag");
  }
  return element;
}

describe("loadWidgetScript", () => {
  it("requests the script once, with integrity and nonce", async () => {
    const first = loadWidgetScript({
      apiBase: "https://api.acme.test/",
      integrity: "sha384-abc",
      nonce: "n0nce",
    });
    const second = loadWidgetScript();
    expect(document.querySelectorAll("script")).toHaveLength(1);
    expect(script().src).toBe("https://api.acme.test/widget/v1/widget.js");
    expect(script().integrity).toBe("sha384-abc");
    expect(script().crossOrigin).toBe("anonymous");
    expect(script().nonce).toBe("n0nce");
    expect(script().dataset.widgetKey).toBeUndefined();
    publishApi(page);
    script().dispatchEvent(new Event("load"));
    await expect(first).resolves.toBe(page);
    await expect(second).resolves.toBe(page);
  });

  it("uses the API the page already has", async () => {
    publishApi(page);
    await expect(loadWidgetScript()).resolves.toBe(page);
    expect(document.querySelector("script")).toBeNull();
  });

  it("defaults to the production script without CORS", () => {
    loadWidgetScript({ timeoutMs: 1 }).catch(() => undefined);
    expect(script().src).toBe("https://api.callmodal.com/widget/v1/widget.js");
    expect(script().crossOrigin).toBeNull();
    script().dispatchEvent(new Event("error"));
  });

  it("removes a failed script so that the next call tries again", async () => {
    const failed = loadWidgetScript();
    script().dispatchEvent(new Event("error"));
    await expect(failed).rejects.toMatchObject({ code: "SCRIPT_LOAD_FAILED" });
    expect(document.querySelector("script")).toBeNull();

    const empty = loadWidgetScript({ scriptUrl: "https://cdn.acme.test/w.js" });
    expect(script().src).toBe("https://cdn.acme.test/w.js");
    script().dispatchEvent(new Event("load"));
    await expect(empty).rejects.toMatchObject({ code: "SCRIPT_LOAD_FAILED" });
  });

  it("gives up after the timeout", async () => {
    vi.useFakeTimers();
    const slow = expect(loadWidgetScript({ timeoutMs: 50 })).rejects.toMatchObject({
      code: "SCRIPT_LOAD_TIMEOUT",
    });
    await vi.advanceTimersByTimeAsync(50);
    await slow;
  });
});
