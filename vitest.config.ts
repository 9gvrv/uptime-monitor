import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    setupFiles: ["./tests/setup.ts"],
    // services/cert-check has its own Node test runner and is not a Vitest
    // project; its node:test files must not be discovered by the root suite.
    exclude: [...configDefaults.exclude, "services/**"],
  },
});
