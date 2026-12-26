import { CallModalProvider } from "@callmodal/react";
import { headers } from "next/headers";
import type { ReactNode } from "react";

import { visitorToken, type Visitor } from "../lib/visitor-token";

export const metadata = { title: "Talk to our agent" };

/** Replace with your own session lookup; `null` keeps the visitor anonymous. */
function currentVisitor(): Visitor | null {
  return null;
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Set by your middleware when the site sends a Content Security Policy.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const visitor = currentVisitor();
  return (
    <html lang="en">
      <body>
        <CallModalProvider
          // A new visitor gets a new widget, so nobody sees someone else's conversation.
          key={visitor?.external_id ?? "anonymous"}
          widgetKey={process.env.NEXT_PUBLIC_CALLMODAL_WIDGET_KEY ?? ""}
          userToken={visitorToken(visitor)}
          nonce={nonce}
          load="lazy"
        >
          {children}
        </CallModalProvider>
      </body>
    </html>
  );
}
