/**
 * Cursor pages of envelope list endpoints (specs/31 §2): `{data: [...], errors: null, pagination: {next_cursor,
 * has_more}}`. Iterating a page yields every item of it and of each following page, re-requesting with
 * `cursor = next_cursor` and the other query parameters unchanged.
 */
import type { QueryValue } from "./request.js";

export type PageQuery = Record<string, QueryValue>;

/** Fetch the raw list body for `query`. */
export type PageFetch = (query: PageQuery) => Promise<unknown>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseItems<T>(body: unknown): T[] {
  const data = isRecord(body) ? body.data : undefined;
  return Array.isArray(data) ? (data as T[]) : [];
}

function parseCursor(body: unknown): { hasMore: boolean; nextCursor: string | null } {
  const pagination = isRecord(body) ? body.pagination : undefined;
  if (!isRecord(pagination)) {
    return { hasMore: false, nextCursor: null };
  }
  const cursor = pagination.next_cursor;
  const nextCursor = typeof cursor === "string" && cursor !== "" ? cursor : null;
  return { hasMore: pagination.has_more === true && nextCursor !== null, nextCursor };
}

/** One page; `for await (const item of page)` walks every following page too. */
export class CursorPage<T> implements AsyncIterable<T> {
  readonly data: T[];
  readonly hasMore: boolean;
  readonly nextCursor: string | null;
  readonly #fetch: PageFetch;
  readonly #query: PageQuery;

  constructor(body: unknown, fetch: PageFetch, query: PageQuery) {
    this.data = parseItems<T>(body);
    const { hasMore, nextCursor } = parseCursor(body);
    this.hasMore = hasMore;
    this.nextCursor = nextCursor;
    this.#fetch = fetch;
    this.#query = query;
  }

  /** Fetch the first page for `query`. */
  static async first<T>(fetch: PageFetch, query: PageQuery): Promise<CursorPage<T>> {
    return new CursorPage<T>(await fetch({ ...query }), fetch, query);
  }

  /** The following page, or `null` on the last one. */
  async nextPage(): Promise<CursorPage<T> | null> {
    if (!this.hasMore || this.nextCursor === null) {
      return null;
    }
    const body = await this.#fetch({ ...this.#query, cursor: this.nextCursor });
    return new CursorPage<T>(body, this.#fetch, this.#query);
  }

  /** This page and every following page. */
  async *iterPages(): AsyncGenerator<CursorPage<T>, void, undefined> {
    yield this;
    for (let page = await this.nextPage(); page !== null; page = await page.nextPage()) {
      yield page;
    }
  }

  async *[Symbol.asyncIterator](): AsyncGenerator<T, void, undefined> {
    for await (const page of this.iterPages()) {
      yield* page.data;
    }
  }
}

/**
 * The result of a list method: `await` it for the first page, or `for await` over it for every item of every page.
 * The first page is requested once, on first use.
 */
export class PagePromise<T> implements PromiseLike<CursorPage<T>>, AsyncIterable<T> {
  readonly #load: () => Promise<CursorPage<T>>;
  #first: Promise<CursorPage<T>> | undefined;

  constructor(fetch: PageFetch, query: PageQuery) {
    this.#load = () => CursorPage.first<T>(fetch, query);
  }

  #page(): Promise<CursorPage<T>> {
    this.#first ??= this.#load();
    return this.#first;
  }

  then<R1 = CursorPage<T>, R2 = never>(
    onfulfilled?: ((page: CursorPage<T>) => R1 | PromiseLike<R1>) | null,
    onrejected?: ((reason: unknown) => R2 | PromiseLike<R2>) | null,
  ): Promise<R1 | R2> {
    return this.#page().then(onfulfilled, onrejected);
  }

  async *[Symbol.asyncIterator](): AsyncGenerator<T, void, undefined> {
    yield* await this.#page();
  }
}
