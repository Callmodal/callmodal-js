// @vitest-environment node
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { VERSION } from "../src/version.js";

const PACKAGE_DIR = fileURLToPath(new URL("..", import.meta.url));
const TSUP = join(PACKAGE_DIR, "node_modules", ".bin", "tsup");
const PROBE =
  "[typeof m.CallModalClient, typeof m.webhooks.verify, typeof m.webhooks.constructEvent, " +
  "typeof new m.CallModalClient({ apiKey: 'k' }).health.get, m.VERSION].join(' ')";

let outDir = "";

beforeAll(() => {
  outDir = mkdtempSync(join(tmpdir(), "callmodal-sdk-build-"));
  execFileSync(TSUP, ["--out-dir", outDir, "--no-sourcemap"], {
    cwd: PACKAGE_DIR,
    stdio: "pipe",
  });
  // mirror the package's "type": "module" so Node reads index.js as ESM and index.cjs as CommonJS
  writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }));
}, 120_000);

afterAll(() => {
  rmSync(outDir, { recursive: true, force: true });
});

function runNode(args: string[]): string {
  return execFileSync(process.execPath, args, { cwd: outDir, encoding: "utf8" }).trim();
}

describe("tsup build", () => {
  it("emits ESM, CJS, and both declaration flavours", () => {
    for (const file of ["index.js", "index.cjs", "index.d.ts", "index.d.cts"]) {
      expect(existsSync(join(outDir, file)), file).toBe(true);
    }
  });

  it("loads with import()", () => {
    const url = new URL(`file://${join(outDir, "index.js")}`).href;
    const output = runNode([
      "--input-type=module",
      "-e",
      `const m = await import(${JSON.stringify(url)}); process.stdout.write(${PROBE});`,
    ]);
    expect(output).toBe(`function function function function ${VERSION}`);
  });

  it("loads with require()", () => {
    const output = runNode([
      "-e",
      `const m = require(${JSON.stringify(join(outDir, "index.cjs"))}); process.stdout.write(${PROBE});`,
    ]);
    expect(output).toBe(`function function function function ${VERSION}`);
  });
});
