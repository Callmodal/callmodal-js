// Place an outbound call, wait for it to finish, and print its transcript.
//
//   CALLMODAL_API_KEY=... node examples/send-call.ts +14155550123
import { CallModalClient } from "@callmodal/sdk";

const FINAL_STATUSES = new Set(["completed", "failed", "no-answer", "busy", "canceled"]);

const phoneNumber = process.argv[2];
if (phoneNumber === undefined) {
  console.error("usage: node examples/send-call.ts <E.164 phone number>");
  process.exit(2);
}

const client = new CallModalClient();

const sent = await client.calls.send({
  phone_number: phoneNumber,
  task: "You are calling to confirm tomorrow's 3 pm appointment. Ask whether the time still works.",
  max_duration: 5,
  record: true,
});
console.info(`call ${sent.call_id}: ${sent.status}`);

let call = await client.calls.get(sent.call_id);
while (!FINAL_STATUSES.has(call.status)) {
  await new Promise((resolve) => setTimeout(resolve, 5_000));
  call = await client.calls.get(sent.call_id);
  console.info(`status: ${call.status}`);
}

const transcript = await client.calls.transcript(sent.call_id, { format: "text" });
console.info(transcript);
