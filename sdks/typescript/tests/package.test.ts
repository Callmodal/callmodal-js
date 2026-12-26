// @vitest-environment node
// Release invariants of the published manifest: the exports map points at what tsup emits, the tarball ships the
// build, npm publishes publicly with provenance, and the API coverage script agrees with the OpenAPI document.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import tsupConfig from "../tsup.config.js";
import { VERSION } from "../src/index.js";

interface Manifest {
  name: string;
  version: string;
  type: string;
  main: string;
  module: string;
  types: string;
  sideEffects: boolean;
  files: string[];
  engines: Record<string, string>;
  license?: string;
  repository: { type: string; url: string; directory: string };
  publishConfig: { access: string; provenance: boolean };
  exports: Record<string, unknown>;
}

const PACKAGE_DIR = fileURLToPath(new URL("..", import.meta.url));
const manifest = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
) as Manifest;

describe("package manifest", () => {
  it("is the public @callmodal/sdk package", () => {
    expect(manifest.name).toBe("@callmodal/sdk");
    expect(manifest.publishConfig).toMatchObject({ access: "public", provenance: true });
    expect(manifest.repository.directory).toBe("sdks/typescript");
    expect(manifest.version).toMatch(/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/);
  });

  it("maps every entry point onto a file tsup emits", () => {
    const options = Array.isArray(tsupConfig) ? tsupConfig[0] : tsupConfig;
    expect(options).toMatchObject({ entry: ["src/index.ts"], format: ["esm", "cjs"], dts: true });
    expect(manifest.type).toBe("module"); // index.js is ESM, index.cjs CommonJS
    expect(manifest.exports).toEqual({
      ".": {
        import: { types: "./dist/index.d.ts", default: "./dist/index.js" },
        require: { types: "./dist/index.d.cts", default: "./dist/index.cjs" },
      },
      "./package.json": "./package.json",
    });
    expect([manifest.main, manifest.module, manifest.types]).toEqual([
      "./dist/index.cjs",
      "./dist/index.js",
      "./dist/index.d.ts",
    ]);
  });

  it("ships the build, has no side effects, and needs Node.js 20 (global Web Crypto)", () => {
    expect(manifest.files).toContain("dist");
    expect(manifest.sideEffects).toBe(false);
    expect(manifest.engines.node).toBe(">=20");
  });

  it("reads VERSION from package.json, so a changeset bump is the only edit a release needs", () => {
    const source = readFileSync(new URL("../src/version.ts", import.meta.url), "utf8");
    expect(source).toContain('from "../package.json"');
    expect(VERSION).toBe(manifest.version);
  });
});

describe("scripts/api-coverage.mjs", () => {
  it("finds no gap between the SDK registry and openapi/openapi.json", () => {
    const output = execFileSync(process.execPath, ["scripts/api-coverage.mjs"], {
      cwd: PACKAGE_DIR,
      encoding: "utf8",
    });
    expect(output).toMatch(/TypeScript SDK coverage: (\d+)\/\1 operations/);
    expect(output).toContain("Missing from the SDK (0): none");
    expect(output).toContain("Registered but not in the document (0): none");
  });

  it("reports a gap and exits 1 when the document has an operation the SDK lacks", () => {
    const document = JSON.parse(
      readFileSync(new URL("../../../openapi/openapi.json", import.meta.url), "utf8"),
    ) as { paths: Record<string, Record<string, unknown>> };
    document.paths["/v1/not-in-sdk"] = { get: { operationId: "not_in_sdk", tags: ["Test"] } };
    const dir = mkdtempSync(join(tmpdir(), "callmodal-api-coverage-"));
    const path = join(dir, "openapi.json");
    writeFileSync(path, JSON.stringify(document));
    let status = 0;
    let output = "";
    try {
      output = execFileSync(process.execPath, ["scripts/api-coverage.mjs", "--openapi", path], {
        cwd: PACKAGE_DIR,
        encoding: "utf8",
      });
    } catch (error) {
      const failure = error as { status: number; stdout: string };
      status = failure.status;
      output = failure.stdout;
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
    expect(status).toBe(1);
    expect(output).toContain("Missing from the SDK (1): not_in_sdk");
  });
});
