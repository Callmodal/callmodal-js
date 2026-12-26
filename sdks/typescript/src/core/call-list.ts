/**
 * The legacy call list `GET /v1/calls` (Decision P18-T02b item 5): `{calls, next_cursor, total_count}` instead of
 * the envelope page. `await` gives the first page (with `total_count`); `for await` yields every call of every page,
 * re-sending the filters with `cursor = next_cursor` until the cursor is empty or a page has no calls. `limit` is the
 * page size.
 */
import type { components } from "../schema.js";
import type { QueryValue } from "./request.js";

export type CallListResponse = components["schemas"]["CallListResponse"];
export type CallListItem = components["schemas"]["CallListItem"];

/** Fetch one raw page for these query parameters. */
export type CallListFetch = (query: Record<string, QueryValue>) => Promise<CallListResponse>;

export class CallList implements PromiseLike<CallListResponse>, AsyncIterable<CallListItem> {
  readonly params: Readonly<Record<string, QueryValue>>;
  readonly #fetch: CallListFetch;
  #first: Promise<CallListResponse> | undefined;

  constructor(fetch: CallListFetch, params: Readonly<Record<string, QueryValue>>) {
    this.#fetch = fetch;
    this.params = params;
  }

  #firstPage(): Promise<CallListResponse> {
    this.#first ??= this.#fetch({ ...this.params });
    return this.#first;
  }

  then<R1 = CallListResponse, R2 = never>(
    onfulfilled?: ((page: CallListResponse) => R1 | PromiseLike<R1>) | null,
    onrejected?: ((reason: unknown) => R2 | PromiseLike<R2>) | null,
  ): Promise<R1 | R2> {
    return this.#firstPage().then(onfulfilled, onrejected);
  }

  /** Every page in order (the first one is fetched once and shared with `await`). */
  async *iterPages(): AsyncGenerator<CallListResponse, void, undefined> {
    let page = await this.#firstPage();
    for (;;) {
      yield page;
      const cursor = page.next_cursor;
      if (cursor === null || cursor === "" || page.calls.length === 0) {
        return;
      }
      page = await this.#fetch({ ...this.params, cursor });
    }
  }

  async *[Symbol.asyncIterator](): AsyncGenerator<CallListItem, void, undefined> {
    for await (const page of this.iterPages()) {
      yield* page.calls;
    }
  }
}
