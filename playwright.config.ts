import { defineConfig, devices } from "@playwright/test";
import { adminUrl, apiUrl, webUrl } from "./tests/e2e/urls";

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: "./output/playwright/test-results",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "./output/playwright/report" }],
  ],
  use: {
    baseURL: webUrl.href,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    video: "off",
  },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        channel:
          process.env.PLAYWRIGHT_CHANNEL ??
          (process.platform === "darwin" ? "msedge" : undefined),
      },
    },
  ],
  webServer: [
    {
      command:
        "bash -lc 'mkdir -p .local && rm -f .local/hardatlas-e2e.db && uv run alembic -c packages/py/data/alembic.ini upgrade head && uv run uvicorn hardatlas_api.app:app --host 127.0.0.1 --port 8000'",
      env: {
        HARDATLAS_DATABASE_URL:
          process.env.HARDATLAS_DATABASE_URL ??
          "sqlite+pysqlite:///./.local/hardatlas-e2e.db",
      },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      url: `${apiUrl}/api/v1/ready`,
    },
    {
      command: "pnpm --filter @hardatlas/web dev --hostname 127.0.0.1",
      env: {
        HARDATLAS_API_URL: apiUrl,
        HARDATLAS_ADMIN_URL: adminUrl.href,
        HARDATLAS_ALLOW_FIXTURE_FALLBACK: "false",
        NEXT_PUBLIC_HARDATLAS_WEB_URL: webUrl.href,
      },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      url: webUrl.href,
    },
    {
      command: "pnpm --filter @hardatlas/admin dev --hostname 127.0.0.1",
      env: {
        HARDATLAS_API_URL: apiUrl,
        NEXT_PUBLIC_HARDATLAS_AUTH_MODE: "development",
      },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      url: adminUrl.href,
    },
  ],
});
