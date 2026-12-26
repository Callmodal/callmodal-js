import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { BASE_URL, server, testClient } from "./helpers.js";

interface Seen {
  authorization: string | null;
  origin: string | null;
  search: string;
}

function recordVisitor(): Seen[] {
  const seen: Seen[] = [];
  server.use(
    http.all(`${BASE_URL}/widget/v1/*`, ({ request }) => {
      seen.push({
        authorization: request.headers.get("Authorization"),
        origin: request.headers.get("Origin"),
        search: new URL(request.url).search,
      });
      return HttpResponse.json({ session_token: "st_1", messages: [] });
    }),
  );
  return seen;
}

const SESSION = { public_key: "pk_1", page_url: "https://shop.example/cart" };

describe("widget visitor API", () => {
  it("sends Origin on session create only when given and keeps the API key", async () => {
    const seen = recordVisitor();
    const { client } = testClient();
    await client.widgets.sessionCreate(SESSION, { origin: "https://shop.example" });
    await client.widgets.sessionCreate(SESSION);
    expect(seen).toEqual([
      { authorization: "Bearer cm_test_key", origin: "https://shop.example", search: "" },
      { authorization: "Bearer cm_test_key", origin: null, search: "" },
    ]);
  });

  it("replaces the API key with the session token for messages", async () => {
    const seen = recordVisitor();
    const { client } = testClient();
    await client.widgets.messagesList({ sessionToken: "st_9", after: "msg_3" });
    await client.widgets.messageCreate(
      { text: "hello" },
      {
        sessionToken: "st_9",
        origin: "https://shop.example",
      },
    );
    expect(seen).toEqual([
      { authorization: "Bearer st_9", origin: null, search: "?after=msg_3" },
      { authorization: "Bearer st_9", origin: "https://shop.example", search: "" },
    ]);
  });

  it("lets per-request headers win over the visitor headers", async () => {
    const seen = recordVisitor();
    const { client } = testClient();
    await client.widgets.messagesList(
      { sessionToken: "st_9" },
      { headers: { Authorization: "Bearer override" } },
    );
    expect(seen[0]?.authorization).toBe("Bearer override");
  });
});
