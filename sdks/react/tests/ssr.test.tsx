// @vitest-environment node
import { renderToString } from "react-dom/server";
import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";

import {
  CallModalProvider,
  CallModalWidget,
  loadWidgetScript,
  useCallModal,
  useCallModalCall,
  useCallModalChat,
} from "../src/index.js";

function Status(): ReactElement {
  const { status } = useCallModal();
  const { state } = useCallModalCall();
  const { messages } = useCallModalChat();
  return (
    <p>
      {status}/{state}/{messages.length}
    </p>
  );
}

describe("server render", () => {
  it("renders the initial state without a browser", () => {
    expect(typeof document).toBe("undefined");
    const html = renderToString(
      <CallModalProvider widgetKey="wgt_demo">
        <Status />
        <CallModalWidget />
      </CallModalProvider>,
    );
    expect(html.replaceAll("<!-- -->", "")).toBe("<p>idle/idle/0</p>");
  });

  it("refuses to load the script", async () => {
    await expect(loadWidgetScript()).rejects.toMatchObject({ code: "NO_BROWSER" });
  });
});
