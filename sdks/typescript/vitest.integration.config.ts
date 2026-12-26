import { defineConfig } from "vitest/config";

/**
 * The stack integration suite (specs/26 §8): the SDK against a running compose API. Only
 * `tests_e2e/test_sdk_typescript.py` runs it, with `CALLMODAL_IT_BASE_URL` and `CALLMODAL_IT_API_KEY` set.
 */
export default defineConfig({
  test: {
    include: ["tests/integration/**/*.test.ts"],
    environment: "node",
    testTimeout: 30_000,
    hookTimeout: 30_000,
    fileParallelism: false,
  },
});
