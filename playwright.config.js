import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  forbidOnly: !!process.env.CI,
  use: { baseURL: 'http://localhost:4173' },
  webServer: {
    command: 'npm start',
    url: 'http://localhost:4173',
    // Reusing a running server would skip the build and test a stale page.
    reuseExistingServer: false,
  },
});
