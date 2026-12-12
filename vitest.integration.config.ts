import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

/**
 * Real-PostgreSQL integration + concurrency tests.
 *
 * These tests share a single isolated database (cascade truncation between
 * tests), so files must run sequentially. Start a disposable local cluster and
 * point TEST_DATABASE_URL at it, e.g.:
 *
 *   TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:55432/lnkademy_test \
 *     npm run test:integration
 *
 * When TEST_DATABASE_URL is absent every suite skips cleanly.
 */
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    include: ["tests/integration/**/*.integration.test.ts"],
    clearMocks: true,
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
