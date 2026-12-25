import {defineConfig, devices} from '@playwright/test';

// The production build with real sign-in and Firestore limits, against local Firebase emulators.
// Only the paid AI provider is replaced. Run it with: npm run test:account
const port = 3100;
export default defineConfig({
  testDir: './tests/account',
  timeout: 45_000,
  workers: 1,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://127.0.0.1:${port}`,
    trace: 'retain-on-failure',
    launchOptions: {executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined},
  },
  webServer: {
    command: 'node .test-build/account-server.mjs',
    url: `http://127.0.0.1:${port}/health`,
    reuseExistingServer: false,
    env: {
      NODE_ENV: 'production', PORT: String(port),
      BAUGUARD_AI_ENABLED: 'true', GEMINI_API_KEY: 'local-stub-only',
      BAUGUARD_AI_USER_DAILY_LIMIT: '2', BAUGUARD_AI_GLOBAL_DAILY_LIMIT: '50',
      FIREBASE_PROJECT_ID: 'demo-bauguard', FIREBASE_WEB_API_KEY: 'demo-key',
      FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099', FIRESTORE_EMULATOR_HOST: '127.0.0.1:8085',
      OPERATOR_NAME: 'Test Betreiber GmbH', OPERATOR_ADDRESS: 'Teststraße 1, 1010 Wien', OPERATOR_EMAIL: 'office@example.test', OPERATOR_BUSINESS: 'Software',
    },
  },
});
