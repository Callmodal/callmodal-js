/**
 * Operation registry for the coverage contract (specs/26 §8): each resource module declares, at module scope, which
 * public operationId each of its methods implements, as a dotted path from the client (`"calls.send"`). The contract
 * test compares the registry with the operationIds of `openapi/openapi.json` in both directions.
 */

const REGISTRY = new Map<string, string>();

/** Record that `methodPath` implements `operationId`; a second, different path for the same id throws. */
export function registerOperation(operationId: string, methodPath: string): void {
  const existing = REGISTRY.get(operationId);
  if (existing !== undefined && existing !== methodPath) {
    throw new Error(
      `Operation ${operationId} is already implemented by ${existing}, not ${methodPath}`,
    );
  }
  REGISTRY.set(operationId, methodPath);
}

/** Register every `operationId → methodPath` pair and return the ids as constants (`OPS.health_get`). */
export function defineOperations<const M extends Record<string, string>>(
  operations: M,
): { readonly [K in keyof M]: K } {
  const ids: Record<string, string> = {};
  for (const [operationId, methodPath] of Object.entries(operations)) {
    registerOperation(operationId, methodPath);
    ids[operationId] = operationId;
  }
  return ids as { readonly [K in keyof M]: K };
}

/** Every registered `operationId → methodPath` pair. */
export function registeredOperations(): ReadonlyMap<string, string> {
  return REGISTRY;
}
