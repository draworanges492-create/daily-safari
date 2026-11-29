import { defineConfig } from '@playwright/test';

// Uses the locally installed Google Chrome (channel: 'chrome') so no browser
// download is needed. Swap to the bundled Chromium with `npx playwright install chromium`
// and removing `channel` if Chrome isn't available (e.g. in CI).
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  use: {
    baseURL: 'http://localhost:4179',
    channel: process.env.PW_CHANNEL ?? 'chrome',
    viewport: { width: 420, height: 860 },
  },
  webServer: {
    command: 'npx vite build && npx vite preview --port 4179 --strictPort',
    url: 'http://localhost:4179',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
