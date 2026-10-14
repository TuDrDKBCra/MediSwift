// @ts-check
const { defineConfig } = require('@playwright/test');

const baseURL = process.env.ACHE_BASE_URL || 'https://ache-swift.web.app';

module.exports = defineConfig({
  testDir: './tests',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL,
    headless: true,
    viewport: { width: 1280, height: 800 },
    ignoreHTTPSErrors: true,
    locale: 'es-MX'
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }]
});
