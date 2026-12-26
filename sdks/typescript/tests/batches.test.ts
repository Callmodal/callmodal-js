import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import type { FileInput } from "../src/index.js";
import { BASE_URL, server, testClient } from "./helpers.js";

interface Part {
  name: string;
  type: string;
  text: string;
}

interface Upload {
  file: Part;
  fields: Record<string, string>;
  idempotencyKey: string | null;
}

function recordUploads(path: string): Upload[] {
  const uploads: Upload[] = [];
  server.use(
    http.post(`${BASE_URL}${path}`, async ({ request }) => {
      const form = await request.formData();
      const file = form.get("file") as File;
      const fields: Record<string, string> = {};
      form.forEach((value, key) => {
        if (key !== "file") {
          fields[key] = value as string;
        }
      });
      uploads.push({
        file: { name: file.name, type: file.type, text: await file.text() },
        fields,
        idempotencyKey: request.headers.get("Idempotency-Key"),
      });
      return HttpResponse.json({ status: "success", batch_id: "b1" });
    }),
  );
  return uploads;
}

const CSV = "phone\n+15550100\n";
const BYTES = new TextEncoder().encode(CSV);

describe("batches CSV uploads", () => {
  it.each<[string, FileInput, Part]>([
    ["text", CSV, { name: "batch.csv", type: "text/csv", text: CSV }],
    ["bytes", BYTES, { name: "batch.csv", type: "text/csv", text: CSV }],
    ["array buffer", BYTES.slice().buffer, { name: "batch.csv", type: "text/csv", text: CSV }],
    ["untyped blob", new Blob([CSV]), { name: "batch.csv", type: "text/csv", text: CSV }],
    [
      "typed blob",
      new Blob([CSV], { type: "application/vnd.ms-excel" }),
      { name: "batch.csv", type: "application/vnd.ms-excel", text: CSV },
    ],
    [
      "file",
      new File([CSV], "leads.csv", { type: "text/plain" }),
      { name: "leads.csv", type: "text/plain", text: CSV },
    ],
    ["untyped file", new File([CSV], "x.csv"), { name: "x.csv", type: "text/csv", text: CSV }],
    [
      "named content",
      { filename: "friday.csv", content: BYTES },
      { name: "friday.csv", type: "text/csv", text: CSV },
    ],
    [
      "named typed content",
      { filename: "f.txt", content: CSV, contentType: "text/plain" },
      { name: "f.txt", type: "text/plain", text: CSV },
    ],
  ])("sends %s as the file part", async (_label, input, expected) => {
    const uploads = recordUploads("/v2/batches/csv");
    const { client } = testClient();
    await expect(client.batches.csv(input)).resolves.toEqual({
      status: "success",
      batch_id: "b1",
    });
    expect(uploads[0]?.file).toMatchObject({
      name: expected.name,
      text: expected.text,
    });
    expect(uploads[0]?.file.type.split(";")[0]).toBe(expected.type);
    expect(uploads[0]?.fields).toEqual({});
  });

  it("JSON-encodes the other fields, drops nullish ones, and keeps an idempotency key", async () => {
    const uploads = recordUploads("/v2/batches/csv");
    const { client } = testClient();
    await client.batches.csv(
      CSV,
      {
        mapping: { phone_number: "phone" },
        dedupe: true,
        encrypted_key: "ek_live_1",
        label: null,
        global: undefined,
      },
      { idempotencyKey: "upload-1" },
    );
    expect(uploads[0]?.fields).toEqual({
      mapping: '{"phone_number":"phone"}',
      dedupe: "true",
      encrypted_key: '"ek_live_1"',
    });
    expect(uploads[0]?.idempotencyKey).toBe("upload-1");
  });

  it("previews a CSV with the same multipart form", async () => {
    const uploads = recordUploads("/v2/batches/csv/preview");
    const { client } = testClient();
    await client.batches.csvPreview(BYTES, { mapping: { phone_number: "phone" } });
    expect(uploads[0]?.file).toMatchObject({ name: "batch.csv", text: CSV });
    expect(uploads[0]?.fields).toEqual({ mapping: '{"phone_number":"phone"}' });
  });
});
