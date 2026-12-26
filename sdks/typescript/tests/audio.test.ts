// @vitest-environment node
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { BadRequestError, type CallModalClient } from "../src/index.js";
import { BASE_URL, server, testClient } from "./helpers.js";

const BYTES = new Uint8Array([0xff, 0xf3, 0x44, 0xc4, 0x00]);

type Synthesize = (client: CallModalClient) => Promise<ArrayBuffer>;

const CASES: [string, string, Synthesize, unknown][] = [
  ["voices.speak", "/v1/speak", (c) => c.voices.speak({ text: "hi" } as never), { text: "hi" }],
  [
    "voices.audioSpeech",
    "/v1/audio/speech",
    (c) => c.voices.audioSpeech({ input: "hi", voice: "v" } as never),
    { input: "hi", voice: "v" },
  ],
  [
    "voices.preview",
    "/v1/voices/vo1/sample",
    (c) => c.voices.preview("vo1", { text: "x" }),
    { text: "x" },
  ],
];

describe("audio answers", () => {
  it.each(CASES)("%s resolves the exact bytes", async (_name, path, run, body) => {
    const seen: { accept: string | null; body: unknown }[] = [];
    server.use(
      http.post(`${BASE_URL}${path}`, async ({ request }) => {
        seen.push({ accept: request.headers.get("Accept"), body: await request.json() });
        return HttpResponse.arrayBuffer(BYTES.slice().buffer, {
          headers: { "Content-Type": "audio/mpeg" },
        });
      }),
    );
    const { client } = testClient();
    const audio = await run(client);
    expect(audio).toBeInstanceOf(ArrayBuffer);
    expect(new Uint8Array(audio)).toEqual(BYTES);
    expect(seen).toEqual([{ accept: "*/*", body }]);
  });

  it("maps a JSON error to the typed API error", async () => {
    server.use(
      http.post(`${BASE_URL}/v1/speak`, () =>
        HttpResponse.json(
          { data: null, errors: [{ error: "VALIDATION_ERROR", message: "text is required" }] },
          { status: 400 },
        ),
      ),
    );
    const { client } = testClient();
    const failure = client.voices.speak({} as never);
    await expect(failure).rejects.toBeInstanceOf(BadRequestError);
    await expect(failure).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });
  });
});
