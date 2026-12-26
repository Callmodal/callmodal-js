/**
 * Route contract runner shared by the resource-route suites: each row calls one SDK method against msw and checks
 * the method, path, query, and body against `openapi/openapi.json`, and the result against the answer kind.
 */
import { readFileSync } from "node:fs";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { registeredOperations } from "../src/core/operations.js";
import { CursorPage } from "../src/core/pagination.js";
import type { CallModalClient } from "../src/index.js";
import { BASE_URL, server, sseResponse, testClient } from "./helpers.js";

const HTTP_METHODS = new Set(["get", "post", "put", "patch", "delete"]);

interface DocOperation {
  method: string;
  template: string;
  envelope: boolean;
  /** The only success answer is a 302 (the SDK returns its `Location`). */
  redirect: boolean;
}

interface DocEntry {
  operationId: string;
  tags?: string[];
  "x-envelope"?: string;
  responses?: Record<string, unknown>;
}

/** The operations of `openapi/openapi.json` tagged with one of `tags`, by operationId. */
export function documentOperations(tags: ReadonlySet<string>): Map<string, DocOperation> {
  const document = JSON.parse(
    readFileSync(new URL("../../../openapi/openapi.json", import.meta.url), "utf8"),
  ) as {
    paths: Record<string, Record<string, DocEntry>>;
  };
  const operations = new Map<string, DocOperation>();
  for (const [template, item] of Object.entries(document.paths)) {
    for (const [method, op] of Object.entries(item)) {
      if (HTTP_METHODS.has(method) && (op.tags ?? []).some((tag) => tags.has(tag))) {
        operations.set(op.operationId, {
          method: method.toUpperCase(),
          template,
          envelope: op["x-envelope"] === "envelope",
          redirect: "302" in (op.responses ?? {}) && !("200" in (op.responses ?? {})),
        });
      }
    }
  }
  return operations;
}

const LEGACY_BODY = { id: "legacy-1", status: "success" };
const ENVELOPE_DATA = [{ id: "item-1" }];
const AUDIO = new Uint8Array([0xff, 0xfb, 0x90, 0x64]);
const LOCATION = "https://files.test/document.pdf";
/** A small JSON body for operations whose body content does not matter to the route check. */
export const B = { name: "x" };
/** Marks a row whose request is a multipart upload. */
export const MULTIPART = Symbol("multipart");

type Run = (client: CallModalClient) => PromiseLike<unknown>;
/**
 * `[operationId, call, expected path + query, expected JSON body (omitted: none sent), expected result (omitted: the
 * default for the answer kind)]`.
 */
export type Row = [string, Run, string, unknown?, unknown?];

/** The first event of a stream (closing it). */
export async function firstEvent(stream: AsyncIterable<unknown>): Promise<unknown> {
  for await (const event of stream) {
    return event;
  }
  return undefined;
}

interface Recorded {
  method: string;
  url: string;
  accept: string | null;
  contentType: string | null;
  text: string;
}

function respond(accept: string | null, operation: DocOperation): Response {
  if (operation.redirect) {
    return new HttpResponse(null, { status: 302, headers: { Location: LOCATION } });
  }
  const { envelope } = operation;
  switch (accept) {
    case "text/event-stream":
      return sseResponse(['event: call.started\ndata: {"call_id":"c1"}\n\n']);
    case "text/plain":
      return HttpResponse.text("text-body");
    case "*/*":
      return HttpResponse.arrayBuffer(AUDIO.slice().buffer, {
        headers: { "Content-Type": "audio/mpeg" },
      });
    default:
      return HttpResponse.json(envelope ? { data: ENVELOPE_DATA, errors: null } : LEGACY_BODY);
  }
}

function expectedResult(accept: string | null, operation: DocOperation): unknown {
  if (operation.redirect) {
    return LOCATION;
  }
  const { envelope } = operation;
  switch (accept) {
    case "text/event-stream":
      return { call_id: "c1", type: "call.started" };
    case "text/plain":
      return "text-body";
    case "*/*":
      return AUDIO.slice().buffer;
    default:
      return envelope ? ENVELOPE_DATA : LEGACY_BODY;
  }
}

function record(operation: DocOperation): Recorded[] {
  const seen: Recorded[] = [];
  server.use(
    http.all(`${BASE_URL}/*`, async ({ request }) => {
      const url = new URL(request.url);
      const accept = request.headers.get("Accept");
      seen.push({
        method: request.method,
        url: `${url.pathname}${url.search}`,
        accept,
        contentType: request.headers.get("Content-Type"),
        text: await request.text(),
      });
      return respond(accept, operation);
    }),
  );
  return seen;
}

function templatePattern(template: string): RegExp {
  return new RegExp(`^${template.replace(/\{[^}]+\}/g, "[^/]+")}$`);
}

/** A suite proving `rows` cover exactly the operations of `tags` (`count` of them) and each route is right. */
export function routeSuite(tags: readonly string[], count: number, rows: readonly Row[]): void {
  const doc = documentOperations(new Set(tags));

  describe(`resource routes (${tags.join(", ")})`, () => {
    it("covers exactly the operations of the tags, each registered", () => {
      const ids = rows.map(([id]) => id);
      expect(new Set(ids).size).toBe(ids.length);
      expect([...ids].sort()).toEqual([...doc.keys()].sort());
      expect(ids).toHaveLength(count);
      for (const id of ids) {
        expect(registeredOperations().get(id), id).toBeTypeOf("string");
      }
    });

    it.each(rows)("%s", async (id, run, url, body, expected) => {
      const found = doc.get(id);
      expect(found, id).toBeDefined();
      const operation = found ?? { method: "", template: "", envelope: false, redirect: false };
      const seen = record(operation);
      const { client } = testClient();
      const result = await run(client);
      expect(seen).toHaveLength(1);
      const [request] = seen;
      expect(request?.method).toBe(operation.method);
      expect(request?.url).toBe(url);
      expect(new URL(url, BASE_URL).pathname).toMatch(templatePattern(operation.template));
      if (body === MULTIPART) {
        expect(request?.contentType).toMatch(/^multipart\/form-data; boundary=/);
      } else if (body === undefined) {
        expect(request?.text).toBe("");
      } else {
        expect(request?.contentType).toBe("application/json");
        expect(JSON.parse(request?.text ?? "")).toEqual(body);
      }
      // A cursor-paginated list resolves to its first page: compare that page's items.
      expect(result instanceof CursorPage ? result.data : result).toEqual(
        expected ?? expectedResult(request?.accept ?? null, operation),
      );
    });
  });
}
