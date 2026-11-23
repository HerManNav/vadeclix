import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:3184';
const chromium = { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined };
const mobileWebKit = process.env.PLAYWRIGHT_MOBILE_ENGINE === 'webkit';

export default defineConfig({
  testDir: './test',
  testMatch: '**/*.spec.mjs',
  globalSetup: './test/browser-server.mjs',
  workers: 2,
  use: {
    baseURL,
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 960 }, launchOptions: chromium } },
    { name: 'mobile', use: { ...devices['iPhone 13'], browserName: mobileWebKit ? 'webkit' : 'chromium', launchOptions: mobileWebKit ? {} : chromium } },
  ],
});
