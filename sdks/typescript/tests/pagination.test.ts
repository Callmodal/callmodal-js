import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { CursorPage, PagePromise } from "../src/index.js";
import { BASE_URL, server, testProbe } from "./helpers.js";

const PAGES: Record<string, { data: number[]; next_cursor: string | null; has_more: boolean }> = {
  "": { data: [1, 2], next_cursor: "c2", has_more: true },
  c2: { data: [3, 4], next_cursor: "c3", has_more: true },
  c3: { data: [5], next_cursor: null, has_more: false },
};

function threePages(): URLSearchParams[] {
  const seen: URLSearchParams[] = [];
  server.use(
    http.get(`${BASE_URL}/v1/items`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      seen.push(params);
      const page = PAGES[params.get("cursor") ?? ""];
      if (page === undefined) {
        return HttpResponse.json({}, { status: 404 });
      }
      return HttpResponse.json({
        data: page.data,
        errors: null,
        pagination: { next_cursor: page.next_cursor, has_more: page.has_more },
      });
    }),
  );
  return seen;
}

const SPEC = { method: "GET", path: "/v1/items", query: { limit: 2, status: "active" } } as const;

describe("cursor pagination", () => {
  it("iterates every item across 3 pages, keeping the query", async () => {
    const seen = threePages();
    const { probe } = testProbe();
    const items: number[] = [];
    for await (const item of probe.list<number>(SPEC)) {
      items.push(item);
    }
    expect(items).toEqual([1, 2, 3, 4, 5]);
    expect(seen.map((p) => p.get("cursor"))).toEqual([null, "c2", "c3"]);
    expect(seen.every((p) => p.get("limit") === "2" && p.get("status") === "active")).toBe(true);
  });

  it("awaits to the first page and walks pages explicitly", async () => {
    const seen = threePages();
    const { probe } = testProbe();
    const listing = probe.list<number>(SPEC);
    expect(listing).toBeInstanceOf(PagePromise);
    const first = await listing;
    expect(first).toBeInstanceOf(CursorPage);
    expect(first).toMatchObject({ data: [1, 2], hasMore: true, nextCursor: "c2" });
    const pages: number[][] = [];
    for await (const page of first.iterPages()) {
      pages.push(page.data);
    }
    expect(pages).toEqual([[1, 2], [3, 4], [5]]);
    const second = await first.nextPage();
    const third = await second?.nextPage();
    expect(third?.hasMore).toBe(false);
    await expect(third?.nextPage()).resolves.toBeNull();
    // the PagePromise fetched its first page once, however often it is awaited
    await listing;
    expect(seen.filter((p) => !p.has("cursor"))).toHaveLength(1);
  });

  it("stops when has_more is true but the cursor is empty", async () => {
    server.use(
      http.get(`${BASE_URL}/v1/items`, () =>
        HttpResponse.json({ data: [1], pagination: { next_cursor: "", has_more: true } }),
      ),
    );
    const { probe } = testProbe();
    const page = await probe.list<number>(SPEC);
    expect(page).toMatchObject({ hasMore: false, nextCursor: null });
    await expect(page.nextPage()).resolves.toBeNull();
  });

  it("sends no query for a list spec without one", async () => {
    const searches: string[] = [];
    server.use(
      http.get(`${BASE_URL}/v1/items`, ({ request }) => {
        searches.push(new URL(request.url).search);
        return HttpResponse.json({ data: [7], pagination: { next_cursor: null, has_more: false } });
      }),
    );
    const { probe } = testProbe();
    const page = await probe.list<number>({ method: "GET", path: "/v1/items" });
    expect(page.data).toEqual([7]);
    expect(searches).toEqual([""]);
  });

  it("treats a body without data or pagination as one empty page", () => {
    const page = new CursorPage<number>({ status: "success" }, () => Promise.resolve({}), {});
    expect(page).toMatchObject({ data: [], hasMore: false, nextCursor: null });
    expect(new CursorPage<number>(null, () => Promise.resolve({}), {}).data).toEqual([]);
  });

  it("propagates the first page's error to await and to for-await", async () => {
    server.use(http.get(`${BASE_URL}/v1/items`, () => HttpResponse.json({}, { status: 404 })));
    const { probe } = testProbe();
    const listing = probe.list<number>(SPEC);
    await expect(listing.then((p) => p.data)).rejects.toMatchObject({ status: 404 });
    await expect(
      (async () => {
        for await (const item of listing) {
          return item;
        }
        return null;
      })(),
    ).rejects.toMatchObject({ status: 404 });
  });
});
