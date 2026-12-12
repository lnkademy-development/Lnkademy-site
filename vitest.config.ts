import { configDefaults, defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Integration tests share one isolated PostgreSQL database, so they run
    // through vitest.integration.config.ts with file parallelism disabled.
    // Keeping them out of the default suite prevents an accidental parallel
    // run when TEST_DATABASE_URL happens to be exported.
    exclude: [...configDefaults.exclude, "tests/integration/**"],
    clearMocks: true,
  },
});
