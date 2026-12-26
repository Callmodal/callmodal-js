import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { encodeQuery, unwrapEnvelope } from "../src/core/request.js";
import { pathOf } from "../src/resources/base.js";
import { readBody } from "../src/core/transport.js";
import { APITimeoutError, BadRequestError, CallModalError } from "../src/index.js";
import { BASE_URL, server, testProbe } from "./helpers.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

interface Recorded {
  method: string;
  url: URL;
  headers: Headers;
  body: string;
}

function record(
  method: "get" | "post" | "patch" | "put" | "delete",
  path: string,
  respond: (count: number) => Response = () => HttpResponse.json({ data: { ok: true } }),
): Recorded[] {
  const seen: Recorded[] = [];
  server.use(
    http[method](`${BASE_URL}${path}`, async ({ request }) => {
      seen.push({
        method: request.method,
        url: new URL(request.url),
        headers: request.headers,
        body: await request.text(),
      });
      return respond(seen.length);
    }),
  );
  return seen;
}

describe("idempotency keys", () => {
  it("generates one key per POST and reuses it across retries", async () => {
    const seen = record("post", "/v1/things", (count) =>
      count === 1
        ? HttpResponse.json({}, { status: 503 })
        : HttpResponse.json({ data: { id: "t1" } }),
    );
    const { probe } = testProbe();
    await expect(probe.send({ method: "POST", path: "/v1/things", json: {} })).resolves.toEqual({
      id: "t1",
    });
    expect(seen).toHaveLength(2);
    const keys = seen.map((r) => r.headers.get("Idempotency-Key"));
    expect(keys[0]).toMatch(UUID);
    expect(keys[1]).toBe(keys[0]);
  });

  it("uses a fresh key for each POST call", async () => {
    const seen = record("post", "/v1/things");
    const { probe } = testProbe();
    await probe.send({ method: "POST", path: "/v1/things" });
    await probe.send({ method: "POST", path: "/v1/things" });
    expect(seen[0]?.headers.get("Idempotency-Key")).not.toBe(
      seen[1]?.headers.get("Idempotency-Key"),
    );
  });

  it("sends an explicit key on POST and DELETE, none on GET", async () => {
    const posts = record("post", "/v1/things");
    const deletes = record("delete", "/v1/things/1");
    const gets = record("get", "/v1/things/1");
    const { probe } = testProbe();
    await probe.send({ method: "POST", path: "/v1/things" }, { idempotencyKey: "key-post" });
    await probe.send({ method: "DELETE", path: "/v1/things/1" }, { idempotencyKey: "key-del" });
    await probe.send({ method: "GET", path: "/v1/things/1" });
    expect(posts[0]?.headers.get("Idempotency-Key")).toBe("key-post");
    expect(deletes[0]?.headers.get("Idempotency-Key")).toBe("key-del");
    expect(gets[0]?.headers.has("Idempotency-Key")).toBe(false);
  });

  it("uses Web Crypto randomUUID by default", async () => {
    const { defaultRuntime } = await import("../src/internal.js");
    expect(defaultRuntime.randomUUID()).toMatch(UUID);
  });
});

describe("encoding", () => {
  it("encodes query values: arrays repeat, nullish dropped, booleans, dates, objects", async () => {
    const seen = record("get", "/v1/things");
    const { probe } = testProbe();
    await probe.send({
      method: "GET",
      path: "/v1/things",
      query: {
        status: ["queued", "completed"],
        missing: undefined,
        cleared: null,
        flag: false,
        limit: 25,
        since: new Date("2026-12-09T00:00:00Z"),
        filter: { a: 1 },
      },
    });
    const params = seen[0]?.url.searchParams;
    expect(params?.getAll("status")).toEqual(["queued", "completed"]);
    expect(params?.has("missing")).toBe(false);
    expect(params?.has("cleared")).toBe(false);
    expect(params?.get("flag")).toBe("false");
    expect(params?.get("limit")).toBe("25");
    expect(params?.get("since")).toBe("2026-12-09T00:00:00.000Z");
    expect(params?.get("filter")).toBe('{"a":1}');
  });

  it("omits the query string when nothing remains", () => {
    expect(encodeQuery({ a: undefined, b: null, c: [] })).toBe("");
    expect(encodeQuery(undefined)).toBe("");
  });

  it("percent-encodes path parameters", async () => {
    expect(pathOf("/v1/things/{id}/items/{n}", "a/b c", 3)).toBe("/v1/things/a%2Fb%20c/items/3");
    expect(() => pathOf("/v1/things/{id}")).toThrow(CallModalError);
    const seen = record("get", "/v1/numbers/:number");
    const { probe } = testProbe();
    await probe.send({ method: "GET", path: pathOf("/v1/numbers/{n}", "+15550100") });
    expect(seen[0]?.url.pathname).toBe("/v1/numbers/%2B15550100");
  });

  it("sends JSON bodies with explicit nulls and without undefined fields", async () => {
    const seen = record("patch", "/v1/things/1");
    const { probe } = testProbe();
    await probe.send({
      method: "PATCH",
      path: "/v1/things/1",
      json: { name: null, label: "x", skipped: undefined },
    });
    expect(seen[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(seen[0]?.body ?? "")).toEqual({ name: null, label: "x" });
  });

  it("sends multipart bodies with their file part and boundary", async () => {
    let received: FormData | null = null;
    let contentType: string | null = null;
    server.use(
      http.post(`${BASE_URL}/v1/upload`, async ({ request }) => {
        contentType = request.headers.get("Content-Type");
        received = await request.formData();
        return HttpResponse.json({ data: { uploaded: true } });
      }),
    );
    const form = new FormData();
    form.append("file", new Blob(["a,b\n1,2\n"], { type: "text/csv" }), "rows.csv");
    form.append("name", "rows");
    const { probe } = testProbe();
    await probe.send({ method: "POST", path: "/v1/upload", form });
    expect(contentType).toMatch(/^multipart\/form-data; boundary=/);
    const file = (received as FormData | null)?.get("file");
    expect(file).toBeInstanceOf(Blob);
    await expect((file as Blob).text()).resolves.toBe("a,b\n1,2\n");
    expect((received as FormData | null)?.get("name")).toBe("rows");
  });
});

describe("response kinds", () => {
  it("unwraps envelopes and leaves legacy bodies alone", () => {
    expect(unwrapEnvelope({ data: [1], errors: null, pagination: null, request_id: "r" })).toEqual([
      1,
    ]);
    expect(unwrapEnvelope({ status: "success", data: 1 })).toEqual({ status: "success", data: 1 });
    expect(unwrapEnvelope("text")).toBe("text");
    expect(unwrapEnvelope(null)).toBeNull();
  });

  it("returns a legacy body unchanged and an empty body as null", async () => {
    record("get", "/v1/legacy", () => HttpResponse.json({ status: "success", call_id: "c1" }));
    record("delete", "/v1/legacy", () => new HttpResponse(null, { status: 204 }));
    const { probe } = testProbe();
    await expect(probe.send({ method: "GET", path: "/v1/legacy" })).resolves.toEqual({
      status: "success",
      call_id: "c1",
    });
    await expect(probe.send({ method: "DELETE", path: "/v1/legacy" })).resolves.toBeNull();
  });

  it("reads text and binary answers with matching Accept headers", async () => {
    const texts = record("get", "/v1/transcript", () => HttpResponse.text("WEBVTT\n"));
    const audio = record(
      "get",
      "/v1/audio",
      () =>
        new HttpResponse(new Uint8Array([1, 2, 3]), { headers: { "Content-Type": "audio/mpeg" } }),
    );
    const { probe } = testProbe();
    await expect(
      probe.send({
        method: "GET",
        path: "/v1/transcript",
        accept: "text",
        headers: { Accept: "text/vtt" },
      }),
    ).resolves.toBe("WEBVTT\n");
    const bytes = await probe.send<ArrayBuffer>({
      method: "GET",
      path: "/v1/audio",
      accept: "binary",
    });
    expect(bytes).toBeInstanceOf(ArrayBuffer);
    expect([...new Uint8Array(bytes)]).toEqual([1, 2, 3]);
    expect(texts[0]?.headers.get("Accept")).toBe("text/vtt");
    expect(audio[0]?.headers.get("Accept")).toBe("*/*");
  });

  it("maps errors of text requests from their JSON body", async () => {
    record("get", "/v1/transcript", () =>
      HttpResponse.json(
        { data: null, errors: [{ error: "INVALID_INPUT", message: "bad format" }] },
        { status: 400 },
      ),
    );
    const { probe } = testProbe();
    const error = await probe
      .send({ method: "GET", path: "/v1/transcript", accept: "text" })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BadRequestError);
    expect(error).toMatchObject({ code: "INVALID_INPUT", message: "bad format" });
  });

  it("returns the Location of a redirect without following it", async () => {
    const followed = record("get", "/download/file.mp3", () => HttpResponse.text("audio"));
    record(
      "get",
      "/v1/recording",
      () =>
        new HttpResponse(null, {
          status: 302,
          headers: { Location: `${BASE_URL}/download/file.mp3` },
        }),
    );
    const { probe } = testProbe();
    await expect(
      probe.send({ method: "GET", path: "/v1/recording", accept: "redirect" }),
    ).resolves.toBe(`${BASE_URL}/download/file.mp3`);
    expect(followed).toHaveLength(0);
  });

  it("rejects a redirect without Location, a 2xx where a redirect was due, and an opaque redirect", async () => {
    record("get", "/v1/recording", () => new HttpResponse(null, { status: 302 }));
    record("get", "/v1/inline", () => HttpResponse.json({ data: 1 }));
    const opaque = Object.defineProperty(new Response(null, { status: 200 }), "type", {
      value: "opaqueredirect",
    });
    const { probe } = testProbe();
    await expect(
      probe.send({ method: "GET", path: "/v1/recording", accept: "redirect" }),
    ).rejects.toThrow(/HTTP 302 has no Location header/);
    await expect(
      probe.send({ method: "GET", path: "/v1/inline", accept: "redirect" }),
    ).rejects.toThrow(/got HTTP 200/);
    const { probe: opaqueProbe } = testProbe({ fetch: () => Promise.resolve(opaque) });
    const error = await opaqueProbe
      .send({ method: "GET", path: "/v1/recording", accept: "redirect" })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(CallModalError);
    expect(String(error)).toMatch(/opaqueredirect/);
  });

  it("reads a non-JSON body as text", async () => {
    await expect(readBody(new Response("plain"))).resolves.toBe("plain");
    await expect(readBody(new Response(""))).resolves.toBeNull();
  });
});

describe("per-request options", () => {
  it("lets per-request headers override client and spec headers", async () => {
    const seen = record("get", "/v1/things");
    const { probe } = testProbe();
    await probe.send(
      {
        method: "GET",
        path: "/v1/things",
        headers: { "X-Spec": "spec", Authorization: "Bearer a" },
      },
      { headers: { Authorization: "Bearer visitor" } },
    );
    expect(seen[0]?.headers.get("Authorization")).toBe("Bearer visitor");
    expect(seen[0]?.headers.get("X-Spec")).toBe("spec");
  });

  it("applies a per-request timeout", async () => {
    const hangingFetch: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("aborted", "AbortError"));
        });
      });
    const { probe } = testProbe({ fetch: hangingFetch, maxRetries: 0 });
    const error = await probe
      .send({ method: "GET", path: "/v1/slow" }, { timeout: 5 })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(APITimeoutError);
    expect(error).toMatchObject({ message: "Request timed out after 5 ms" });
  });

  it("rejects with the caller's abort reason after a single attempt", async () => {
    let attempts = 0;
    const controller = new AbortController();
    const hangingFetch: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        attempts += 1;
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("aborted", "AbortError"));
        });
        controller.abort(new DOMException("caller gave up", "AbortError"));
      });
    const { probe, sleeps } = testProbe({ fetch: hangingFetch });
    const error = await probe
      .send({ method: "GET", path: "/v1/slow" }, { signal: controller.signal })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DOMException);
    expect(error).toMatchObject({ name: "AbortError", message: "caller gave up" });
    expect(attempts).toBe(1);
    expect(sleeps).toEqual([]);
  });

  it("does not start a request whose signal is already aborted", async () => {
    let attempts = 0;
    const countingFetch: typeof fetch = () => {
      attempts += 1;
      return Promise.resolve(Response.json({}));
    };
    const { probe } = testProbe({ fetch: countingFetch });
    await expect(
      probe.send({ method: "GET", path: "/v1/x" }, { signal: AbortSignal.abort("stop") }),
    ).rejects.toBe("stop");
    expect(attempts).toBe(0);
  });
});
