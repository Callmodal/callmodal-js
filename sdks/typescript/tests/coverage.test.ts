// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  defineOperations,
  registeredOperations,
  registerOperation,
} from "../src/core/operations.js";
import { CallModalClient } from "../src/index.js";

const HTTP_METHODS = new Set(["get", "post", "put", "patch", "delete"]);

function publicOperationIds(): Set<string> {
  const document = JSON.parse(
    readFileSync(new URL("../../../openapi/openapi.json", import.meta.url), "utf8"),
  ) as { paths: Record<string, Record<string, { operationId?: string }>> };
  const ids = new Set<string>();
  for (const item of Object.values(document.paths)) {
    for (const [method, operation] of Object.entries(item)) {
      if (HTTP_METHODS.has(method) && operation.operationId !== undefined) {
        ids.add(operation.operationId);
      }
    }
  }
  return ids;
}

function resolveMethod(root: unknown, methodPath: string): unknown {
  let target: unknown = root;
  let owner: unknown = undefined;
  for (const part of methodPath.split(".")) {
    owner = target;
    target = (target as Record<string, unknown> | undefined)?.[part];
  }
  return typeof target === "function" && owner !== undefined ? target : undefined;
}

describe("operation registry", () => {
  it("rejects a second, different method for the same operationId", () => {
    registerOperation("test_dup_op", "tests.first");
    registerOperation("test_dup_op", "tests.first");
    expect(() => {
      registerOperation("test_dup_op", "tests.second");
    }).toThrow(/already implemented by tests.first/);
  });

  it("returns the ids as constants", () => {
    const ops = defineOperations({ test_const_op: "tests.constant" });
    expect(ops.test_const_op).toBe("test_const_op");
    expect(registeredOperations().get("test_const_op")).toBe("tests.constant");
  });

  it("maps every registered SDK operation to a public operationId and a client method", () => {
    const ids = publicOperationIds();
    const client = new CallModalClient({ apiKey: "k", baseURL: "http://api.test" });
    const sdk = [...registeredOperations()].filter(([id]) => !id.startsWith("test_"));
    expect(sdk.length).toBeGreaterThan(0);
    for (const [operationId, methodPath] of sdk) {
      expect(ids, operationId).toContain(operationId);
      expect(resolveMethod(client, methodPath), methodPath).toBeTypeOf("function");
    }
    expect(registeredOperations().get("health_get")).toBe("health.get");
  });
});

describe("coverage contract (specs/26 §8)", () => {
  const sdkOperations = (): Map<string, string> =>
    new Map([...registeredOperations()].filter(([id]) => !id.startsWith("test_")));

  it("implements every public operationId of openapi.json on the client", () => {
    const client = new CallModalClient({ apiKey: "k", baseURL: "http://api.test" });
    const registered = sdkOperations();
    const missing = [...publicOperationIds()].filter((id) => !registered.has(id));
    expect(missing).toEqual([]);
    for (const [operationId, methodPath] of registered) {
      expect(resolveMethod(client, methodPath), operationId).toBeTypeOf("function");
    }
  });

  it("registers no operationId the document does not have", () => {
    const ids = publicOperationIds();
    const unknown = [...sdkOperations().keys()].filter((id) => !ids.has(id));
    expect(unknown).toEqual([]);
  });

  it("covers all 340 operations, one method each", () => {
    const registered = sdkOperations();
    expect(publicOperationIds().size).toBe(340);
    expect(registered.size).toBe(340);
    expect(new Set(registered.values()).size).toBe(340);
  });
});
