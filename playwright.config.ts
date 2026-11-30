import { defineConfig, devices, type Project } from '@playwright/test';

const BASE_URL = 'http://localhost:3000';
const FUNCTIONAL_SPECS = /functional[\\/].*\.spec\.ts$/;
const LAYOUT_SPECS = /layout[\\/].*\.spec\.ts$/;
const allBrowsers = Boolean(process.env.E2E_ALL_BROWSERS);

const chromiumProjects: Project[] = [
  {
    name: 'desktop-chromium',
    testMatch: FUNCTIONAL_SPECS,
    use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
  },
  {
    name: 'desktop-1920',
    testMatch: FUNCTIONAL_SPECS,
    use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 } },
  },
  {
    name: 'mobile-pixel',
    testMatch: FUNCTIONAL_SPECS,
    use: { ...devices['Pixel 7'], hasTouch: true, isMobile: true },
  },
  {
    name: 'tablet',
    testMatch: FUNCTIONAL_SPECS,
    use: { ...devices['iPad (gen 7)'], browserName: 'chromium' },
  },
  {
    name: 'layout',
    testMatch: LAYOUT_SPECS,
    use: { ...devices['Desktop Chrome'] },
  },
];

const otherBrowserProjects: Project[] = [
  {
    name: 'mobile-iphone',
    testMatch: FUNCTIONAL_SPECS,
    use: { ...devices['iPhone 14'] },
  },
  {
    name: 'desktop-firefox',
    testMatch: FUNCTIONAL_SPECS,
    use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 800 } },
  },
];

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: process.env.CI ? 2 : 1,
  timeout: 60_000,
  expect: { timeout: 7_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: BASE_URL,
    locale: 'en-US',
    timezoneId: 'UTC',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: allBrowsers ? [...chromiumProjects, ...otherBrowserProjects] : chromiumProjects,
  webServer: {
    command: 'npm run start',
    url: BASE_URL,
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
