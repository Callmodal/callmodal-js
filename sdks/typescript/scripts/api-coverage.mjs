#!/usr/bin/env node
// API coverage check: compares the operations the SDK registers (`defineOperations({...})` in src/resources/*.ts)
// with the operationIds of the public OpenAPI document, without building or installing anything.
//
//   node scripts/api-coverage.mjs                    # summary; exit 1 on any gap
//   node scripts/api-coverage.mjs --markdown         # per-tag table plus the gap lists, for RELEASE_AUDIT.md
//   node scripts/api-coverage.mjs --openapi <path>   # another document (default ../../openapi/openapi.json)
//
// A gap is an operationId of the document with no SDK method, an SDK registration for an id the document does not
// have, or a registration whose method name is not defined in the resource sources. The runtime proof that every
// registered method resolves on `new CallModalClient()` is tests/coverage.test.ts.
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const PACKAGE_DIR = fileURLToPath(new URL("..", import.meta.url));
const RESOURCES_DIR = join(PACKAGE_DIR, "src", "resources");
const HTTP_METHODS = new Set(["get", "post", "put", "patch", "delete"]);

function parseArgs(argv) {
  const args = {
    markdown: false,
    openapi: join(PACKAGE_DIR, "..", "..", "openapi", "openapi.json"),
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--markdown") args.markdown = true;
    else if (arg === "--openapi" && argv[index + 1] !== undefined) {
      args.openapi = argv[index + 1];
      index += 1;
    } else {
      process.stderr.write(`unknown argument: ${arg}\n`);
      process.exit(2);
    }
  }
  return args;
}

function documentOperations(path) {
  const document = JSON.parse(readFileSync(path, "utf8"));
  const operations = new Map();
  for (const [route, item] of Object.entries(document.paths ?? {})) {
    for (const [method, operation] of Object.entries(item)) {
      if (HTTP_METHODS.has(method) && typeof operation?.operationId === "string") {
        operations.set(operation.operationId, {
          method: method.toUpperCase(),
          route,
          tag: operation.tags?.[0] ?? "(untagged)",
        });
      }
    }
  }
  return operations;
}

function sdkRegistrations() {
  const registrations = new Map();
  const methodNames = new Set();
  for (const file of readdirSync(RESOURCES_DIR)
    .filter((name) => name.endsWith(".ts"))
    .sort()) {
    const source = readFileSync(join(RESOURCES_DIR, file), "utf8");
    for (const match of source.matchAll(/^\s+(?:async\s+)?([A-Za-z_$][\w$]*)\s*[(<]/gm)) {
      methodNames.add(match[1]);
    }
    for (const block of source.matchAll(/defineOperations\(\{([\s\S]*?)\}\)/g)) {
      for (const pair of block[1].matchAll(/([A-Za-z_][\w]*)\s*:\s*"([\w.]+)"/g)) {
        const [, operationId, methodPath] = pair;
        const previous = registrations.get(operationId);
        if (previous !== undefined && previous.methodPath !== methodPath) {
          throw new Error(
            `${operationId} is registered twice: ${previous.methodPath} and ${methodPath}`,
          );
        }
        registrations.set(operationId, { methodPath, file });
      }
    }
  }
  return { registrations, methodNames };
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const operations = documentOperations(args.openapi);
  const { registrations, methodNames } = sdkRegistrations();

  const missing = [...operations.keys()].filter((id) => !registrations.has(id)).sort();
  const unknown = [...registrations.keys()].filter((id) => !operations.has(id)).sort();
  const undefinedMethods = [...registrations]
    .filter(([, { methodPath }]) => !methodNames.has(methodPath.split(".").at(-1)))
    .map(([id, { methodPath }]) => `${id} → ${methodPath}`)
    .sort();

  const byTag = new Map();
  for (const [id, { tag }] of operations) {
    const row = byTag.get(tag) ?? { total: 0, covered: 0 };
    row.total += 1;
    if (registrations.has(id)) row.covered += 1;
    byTag.set(tag, row);
  }

  const covered = operations.size - missing.length;
  const lines = [];
  if (args.markdown) {
    lines.push("| Tag | Operations | Covered |", "|---|---:|---:|");
    for (const [tag, row] of [...byTag].sort(([a], [b]) => a.localeCompare(b))) {
      lines.push(`| ${tag} | ${row.total} | ${row.covered} |`);
    }
    lines.push(`| **Total** | **${operations.size}** | **${covered}** |`, "");
  }
  lines.push(
    `TypeScript SDK coverage: ${covered}/${operations.size} operations of ${relative(process.cwd(), args.openapi)}`,
    `Missing from the SDK (${missing.length}): ${missing.length ? missing.join(", ") : "none"}`,
    `Registered but not in the document (${unknown.length}): ${unknown.length ? unknown.join(", ") : "none"}`,
    `Registered method not defined in src/resources (${undefinedMethods.length}): ${
      undefinedMethods.length ? undefinedMethods.join(", ") : "none"
    }`,
  );
  process.stdout.write(`${lines.join("\n")}\n`);
  process.exit(missing.length + unknown.length + undefinedMethods.length === 0 ? 0 : 1);
}

main();
