import { CallModalProvider } from "@callmodal/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./App";

const root = document.getElementById("root");
if (root === null) {
  throw new Error("index.html has no #root element");
}

createRoot(root).render(
  <StrictMode>
    <CallModalProvider
      widgetKey={import.meta.env.VITE_CALLMODAL_WIDGET_KEY}
      apiBase={import.meta.env.VITE_CALLMODAL_API_BASE}
      onError={(error) => {
        console.info(`CallModal: ${error.code} ${error.message}`);
      }}
    >
      <App />
    </CallModalProvider>
  </StrictMode>,
);
