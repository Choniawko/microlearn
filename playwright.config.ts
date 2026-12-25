import { defineConfig, devices } from '@playwright/test';

/** Testy chodzą po produkcyjnym buildzie, bo tylko on ma service workera. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4174', trace: 'retain-on-failure', locale: 'pl-PL' },
  webServer: { command: 'npx vite preview --port 4174 --strictPort', url: 'http://localhost:4174', reuseExistingServer: !process.env['CI'] },
  projects: [
    { name: 'iphone', use: { ...devices['iPhone 13'], browserName: 'chromium' } },
    { name: 'iphone-se', use: { ...devices['iPhone SE'], browserName: 'chromium' }, testMatch: /layout/ },
    { name: 'ipad', use: { ...devices['iPad (gen 7)'], browserName: 'chromium' }, testMatch: /layout/ },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testMatch: /layout/ },
  ],
});
