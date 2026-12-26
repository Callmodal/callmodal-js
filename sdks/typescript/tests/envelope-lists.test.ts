import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import type { CallModalClient } from "../src/index.js";
import { BASE_URL, server, testClient } from "./helpers.js";

type Lister = (client: CallModalClient) => AsyncIterable<{ id: string }>;

const LISTS: [string, string, Lister, Record<string, string>][] = [
  [
    "personas.list",
    "/v1/personas",
    (c) => c.personas.list({ search: "bella" }) as never,
    { search: "bella" },
  ],
  [
    "agents.list",
    "/v1/agents",
    (c) => c.agents.list({ search: "front", limit: 2 }) as never,
    { search: "front", limit: "2" },
  ],
  [
    "agents.experiments.list",
    "/v1/experiments",
    (c) => c.agents.experiments.list({ agent_id: "a1", status: "running" }) as never,
    { agent_id: "a1", status: "running" },
  ],
];

describe("envelope lists", () => {
  it.each(LISTS)(
    "%s paginates with cursor and keeps its filters",
    async (_name, path, list, filters) => {
      const seen: URLSearchParams[] = [];
      server.use(
        http.get(`${BASE_URL}${path}`, ({ request }) => {
          const params = new URL(request.url).searchParams;
          seen.push(params);
          const second = params.get("cursor") === "n2";
          return HttpResponse.json({
            data: second ? [{ id: "x3" }] : [{ id: "x1" }, { id: "x2" }],
            errors: null,
            pagination: { next_cursor: second ? null : "n2", has_more: !second },
          });
        }),
      );
      const { client } = testClient();
      const found: string[] = [];
      for await (const item of list(client)) {
        found.push(item.id);
      }
      expect(found).toEqual(["x1", "x2", "x3"]);
      expect(seen.map((p) => p.get("cursor"))).toEqual([null, "n2"]);
      for (const params of seen) {
        for (const [key, value] of Object.entries(filters)) {
          expect(params.get(key)).toBe(value);
        }
      }
    },
  );
});
