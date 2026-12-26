// Place a call and print its live events (transcript turns, tool calls, status changes) as they happen.
//
//   CALLMODAL_API_KEY=... node examples/stream-call-events.ts +14155550123
import { CallModalClient } from "@callmodal/sdk";

const phoneNumber = process.argv[2];
if (phoneNumber === undefined) {
  console.error("usage: node examples/stream-call-events.ts <E.164 phone number>");
  process.exit(2);
}

const client = new CallModalClient();
const { call_id: callId } = await client.calls.send({
  phone_number: phoneNumber,
  task: "Introduce yourself and ask how the caller's day is going.",
  max_duration: 2,
});

// The stream reconnects with Last-Event-ID after a dropped connection; Ctrl-C (or the signal) ends it.
const controller = new AbortController();
process.once("SIGINT", () => {
  controller.abort();
});

const stream = client.calls.events(callId, { signal: controller.signal });
try {
  for await (const event of stream) {
    console.info(event.type, JSON.stringify(event));
  }
} catch (error) {
  if (!controller.signal.aborted) throw error;
} finally {
  stream.close();
}
