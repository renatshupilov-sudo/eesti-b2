import { defineConfig, devices } from '@playwright/test';

/**
 * Browser tests run against the production build served under /eesti-b2/,
 * exactly like GitHub Pages, so base-path and routing problems are caught.
 * PW_CHROMIUM_PATH lets environments with a preinstalled Chromium use it.
 */
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173/eesti-b2/',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], launchOptions: { executablePath } } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'], launchOptions: { executablePath } } },
    // WebKit is the engine closest to Safari / iOS. Environments without WebKit
    // binaries can skip it with PW_SKIP_WEBKIT=1 (CI always runs it).
    ...(process.env.PW_SKIP_WEBKIT
      ? []
      : [
          { name: 'desktop-webkit', use: { ...devices['Desktop Safari'] } },
          { name: 'mobile-webkit', use: { ...devices['iPhone 15'] } },
        ]),
  ],
  webServer: {
    command: 'npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173/eesti-b2/',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
