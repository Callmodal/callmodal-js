// Create a small Conversational Pathway and test it in a text chat, without placing a phone call.
//
//   CALLMODAL_API_KEY=... node examples/pathway-chat.ts
import { CallModalClient } from "@callmodal/sdk";

const client = new CallModalClient();

const pathway = await client.pathways.create({
  name: "Example: opening hours",
  description: "Answers questions about the opening hours.",
  nodes: [
    {
      id: "start",
      type: "Default",
      data: {
        name: "Greeting",
        isStart: true,
        prompt: "Greet the caller and answer: the shop is open 9 am to 5 pm, Monday to Friday.",
      },
    },
  ],
  edges: [],
});
console.info(`pathway ${pathway.pathway_id} (version ${pathway.version_number})`);

const chat = await client.pathways.chatCreate({ pathway_id: pathway.pathway_id });
console.info("agent:", chat.assistant_messages.join(" "));

const reply = await client.pathways.chatSend(chat.chat_id, {
  message: "Are you open on Saturday?",
});
console.info("agent:", reply.assistant_messages.join(" "));
console.info(`node ${reply.current_node_id}, ended: ${String(reply.ended)}`);

await client.pathways.delete(pathway.pathway_id);
