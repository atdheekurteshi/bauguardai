import { defineConfig, devices } from '@playwright/test';

// server.ts always listens on port 3000.
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000';
// Most browser specs navigate to process.env.BAUGUARD_UI_URL; point them at the same server by default.
process.env.BAUGUARD_UI_URL ??= baseURL;

export default defineConfig({
  testDir: './tests',
  // *.test.* files are node:test unit tests (see the test:* scripts), not Playwright specs.
  testMatch: '**/*.spec.{ts,mjs}',
  timeout: 30_000,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Starts the dev server (Express + Vite middleware) unless one is already running.
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: 'npm run dev',
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
        env: { DISABLE_HMR: 'true' },
      },
});
