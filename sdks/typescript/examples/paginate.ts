// Walk cursor-paginated lists: the first page alone, then every item of every page.
//
//   CALLMODAL_API_KEY=... node examples/paginate.ts
import { CallModalClient } from "@callmodal/sdk";

const client = new CallModalClient();

const first = await client.auditLogs.list({ limit: 20 });
console.info(`first page: ${first.data.length} entries, more: ${String(first.hasMore)}`);
for (const entry of first.data) {
  console.info(entry.created_at, entry.action);
}

let completed = 0;
for await (const call of client.calls.list({ limit: 100 })) {
  if (call.status === "completed") completed += 1;
}
console.info(`completed calls: ${completed}`);
