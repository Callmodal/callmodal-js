// Start a batch of calls from a list of numbers and poll its progress until it finishes.
//
//   CALLMODAL_API_KEY=... node examples/batch-calls.ts +14155550123 +14155550124
import { CallModalClient } from "@callmodal/sdk";

const FINAL_STATUSES = new Set(["completed", "stopped", "failed"]);

const numbers = process.argv.slice(2);
if (numbers.length === 0) {
  console.error("usage: node examples/batch-calls.ts <E.164 number> [<E.164 number> ...]");
  process.exit(2);
}

const client = new CallModalClient();

const batch = await client.batches.create({
  label: "Appointment reminders",
  global: { task: "Remind the person of their appointment tomorrow at 3 pm.", max_duration: 3 },
  call_objects: numbers.map((phoneNumber) => ({ phone_number: phoneNumber })),
});
console.info(`batch ${batch.batch_id}: ${batch.status}, ${batch.calls_total} calls`);

for (;;) {
  const progress = await client.batches.get(batch.batch_id);
  console.info(
    `${progress.status}: ${progress.calls_completed}/${progress.calls_total} completed, ` +
      `${progress.calls_failed} failed`,
  );
  if (FINAL_STATUSES.has(progress.status)) break;
  await new Promise((resolve) => setTimeout(resolve, 10_000));
}
