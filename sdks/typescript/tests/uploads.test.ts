// @vitest-environment node
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { guessContentType, toFormFile } from "../src/core/files.js";
import { BASE_URL, server, testClient } from "./helpers.js";

function captureForm(path: string): Promise<FormData>[] {
  const forms: Promise<FormData>[] = [];
  server.use(
    http.post(`${BASE_URL}${path}`, ({ request }) => {
      forms.push(request.formData());
      return HttpResponse.json({ data: { id: "r1" }, errors: null });
    }),
  );
  return forms;
}

async function only(forms: Promise<FormData>[]): Promise<FormData> {
  expect(forms).toHaveLength(1);
  const [form] = forms;
  if (form === undefined) {
    throw new Error("no form recorded");
  }
  return form;
}

function fileParts(form: FormData, field: string): File[] {
  return form.getAll(field).map((part) => {
    expect(part).toBeInstanceOf(File);
    return part as File;
  });
}

describe("content types", () => {
  it.each([
    ["a.pdf", "application/pdf"],
    ["notes.TXT", "text/plain"],
    ["readme.md", "text/markdown"],
    ["readme.markdown", "text/markdown"],
    ["doc.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
    ["page.htm", "text/html"],
    ["rows.csv", "text/csv"],
    ["voice.mp3", "audio/mpeg"],
    ["voice.m4a", "audio/mp4"],
    ["voice.flac", "audio/flac"],
    ["archive.xyz", "application/octet-stream"],
    ["no-extension", "application/octet-stream"],
  ])("%s is %s", (name, type) => {
    expect(guessContentType(name)).toBe(type);
  });

  it("keeps an explicit default type and a typed Blob", () => {
    expect(toFormFile("a,b", "batch.csv", "text/csv")[0].type).toBe("text/csv");
    const blob = new Blob(["x"], { type: "text/html" });
    expect(toFormFile(blob, "document.txt")[0]).toBe(blob);
    expect(toFormFile(new File(["x"], "n.wav"), "sample.mp3")[0].type).toBe("audio/wav");
    const [unnamed, name] = toFormFile(new File(["x"], ""), "sample.mp3");
    expect([unnamed.type, name]).toEqual(["audio/mpeg", "sample.mp3"]);
  });
});

describe("knowledge uploads", () => {
  it("repeats the file field and sends the other fields as plain text", async () => {
    const forms = captureForm("/v1/knowledge/upload");
    const { client } = testClient();
    const result = await client.knowledge.upload(
      [
        new File(["# Hi"], "faq.md", { type: "text/markdown" }),
        { filename: "a.pdf", content: new Uint8Array([37, 80]) },
      ],
      { name: "Docs", kb_id: "KB-1" },
    );
    expect(result).toEqual({ id: "r1" });
    const form = await only(forms);
    const files = fileParts(form, "file");
    expect(files.map((file) => [file.name, file.type])).toEqual([
      ["faq.md", "text/markdown"],
      ["a.pdf", "application/pdf"],
    ]);
    expect(await files[0]?.text()).toBe("# Hi");
    expect(form.get("name")).toBe("Docs");
    expect(form.get("kb_id")).toBe("KB-1");
    expect(form.has("description")).toBe(false);
  });

  it("names bare bytes document.txt and guesses text/plain", async () => {
    const forms = captureForm("/v1/knowledge/upload");
    const { client } = testClient();
    await client.knowledge.upload(new TextEncoder().encode("plain"));
    const [file] = fileParts(await only(forms), "file");
    expect([file?.name, file?.type]).toEqual(["document.txt", "text/plain"]);
    expect(await file?.text()).toBe("plain");
  });

  it("uploads one file to a compat vector store", async () => {
    const forms = captureForm("/v1/knowledgebases/upload");
    const { client } = testClient();
    await client.knowledge.vectors.upload(
      { filename: "x.bin", content: "data", contentType: "text/csv" },
      { description: "d" },
    );
    const form = await only(forms);
    const files = fileParts(form, "file");
    expect(files.map((file) => [file.name, file.type])).toEqual([["x.bin", "text/csv"]]);
    expect(form.get("description")).toBe("d");
  });
});

describe("voice uploads", () => {
  it("encodes clone fields: objects and arrays as JSON, booleans as words, nullish dropped", async () => {
    const forms = captureForm("/v1/voices/clone");
    const { client } = testClient();
    await client.voices.clone([new Uint8Array([1, 2]), new File(["w"], "b.wav")], {
      name: "Me",
      labels: { accent: "british" },
      language_codes: ["en", "fr"],
      remove_background_noise: true,
      description: undefined,
    });
    const form = await only(forms);
    const files = fileParts(form, "files");
    expect(files.map((file) => [file.name, file.type])).toEqual([
      ["sample.mp3", "audio/mpeg"],
      ["b.wav", "audio/wav"],
    ]);
    expect(form.get("name")).toBe("Me");
    expect(form.get("labels")).toBe('{"accent":"british"}');
    expect(form.get("language_codes")).toBe('["en","fr"]');
    expect(form.get("remove_background_noise")).toBe("true");
    expect(form.has("description")).toBe(false);
  });

  it("passes pre-encoded JSON strings through and adds a single sample", async () => {
    const clones = captureForm("/v1/voices/clone");
    const { client } = testClient();
    await client.voices.clone(new Uint8Array([1]), { name: "Me", labels: '{"age":"young"}' });
    expect((await only(clones)).get("labels")).toBe('{"age":"young"}');

    const samples = captureForm("/v1/voices/vo1/samples");
    await client.voices.samples.add("vo1", new ArrayBuffer(3), { remove_background_noise: false });
    const form = await only(samples);
    expect(fileParts(form, "files").map((file) => [file.name, file.size])).toEqual([
      ["sample.mp3", 3],
    ]);
    expect(form.get("remove_background_noise")).toBe("false");
  });
});
