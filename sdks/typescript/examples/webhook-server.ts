// A minimal Node.js webhook receiver: verify the signature on the raw body, then handle the event.
//
//   CALLMODAL_WEBHOOK_SECRET=whsec_... node examples/webhook-server.ts
// To test locally, run `cm webhooks listen --forward-to http://localhost:3000/webhooks` and use the CLI signing
// secret (`client.webhooks.cliSecretGet()`), which differs from the org's delivery secret.
import { createServer } from "node:http";

import { WebhookVerificationError, webhooks } from "@callmodal/sdk";

const secret = process.env.CALLMODAL_WEBHOOK_SECRET;
if (secret === undefined || secret === "") {
  console.error("set CALLMODAL_WEBHOOK_SECRET to the endpoint's signing secret");
  process.exit(2);
}

const server = createServer((request, response) => {
  if (request.method !== "POST" || request.url !== "/webhooks") {
    response.writeHead(404).end();
    return;
  }
  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => chunks.push(chunk));
  request.on("end", () => {
    // Verify the exact bytes that arrived, before any JSON parsing.
    const rawBody = new Uint8Array(Buffer.concat(chunks));
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(request.headers)) {
      if (typeof value === "string") headers[name] = value;
    }
    webhooks
      .constructEvent(rawBody, headers, secret)
      .then(({ kind, event }) => {
        if (kind === "envelope") console.info(`event ${event.type} (${event.id})`);
        else console.info(`${kind} webhook received`);
        response.writeHead(204).end();
      })
      .catch((error: unknown) => {
        if (error instanceof WebhookVerificationError) {
          response.writeHead(400).end("invalid signature");
          return;
        }
        console.error(error);
        response.writeHead(500).end();
      });
  });
});

server.listen(3000, () => {
  console.info("listening on http://localhost:3000/webhooks");
});
