// Create a knowledge base from text, search it, and delete it again.
//
//   CALLMODAL_API_KEY=... node examples/knowledge-base.ts
import { CallModalClient } from "@callmodal/sdk";

const client = new CallModalClient();

const ingested = await client.knowledge.text({
  name: "Returns policy",
  text:
    "Items can be returned within 30 days of delivery with the receipt. " +
    "Refunds go back to the original payment method within 5 business days.",
});
const kbId = ingested.kb.id;
console.info(`knowledge base ${kbId}: ${ingested.kb.status}`);

// Ingestion runs in the background: wait for it before searching.
let base = await client.knowledge.get(kbId);
while (base.status === "PROCESSING") {
  await new Promise((resolve) => setTimeout(resolve, 2_000));
  base = await client.knowledge.get(kbId);
}
if (base.status === "FAILED") throw new Error(`ingestion of ${kbId} failed`);

const hits = await client.knowledge.search(kbId, { query: "How long do refunds take?", top_k: 3 });
for (const hit of hits) {
  console.info(hit.score.toFixed(3), hit.content);
}

await client.knowledge.delete(kbId);
