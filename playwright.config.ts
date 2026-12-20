# Playwright Configuration

## Overview
Playwright is configured for end-to-end testing of the developer portfolio platform. Tests cover both the public site and the admin CMS panel.

## Prerequisites

### Browser Installation
Playwright browsers require internet access to download. Run the following on a machine with internet:

```powershell
# Install Chromium (required for E2E tests)
npx.cmd playwright install chromium

# Or install all browsers
npx.cmd playwright install
```

### Network Note
If the CDN is not accessible (as in restricted network environments), download the browsers manually:

1. Visit https://playwright.dev/docs/install
2. Download the appropriate browser binaries for Windows
3. Place them in the expected location or set `PLAYWRIGHT_BROWSERS_PATH`

## Configuration

### Playwright Config
The Playwright configuration is at `playwright.config.ts`:

```typescript
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30000,
  retries: process.env.CI ? 0 : 0,
  expect: {
    timeout: 5000,
  },
  fullyParallel: true,
  workers: process.env.CI ? 1 : undefined,

  reporter: [
    ['list'],
    ['html', { output: 'playwright-report' }],
  ],

  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:4000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    viewport: { width: 1440, height: 900 },
  },

  projects: [
    {
      name: 'Chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    // {
    //   name: 'Firefox',
    //   use: { ...devices['Desktop Firefox'] },
    // },
    // {
    //   name: 'WebKit',
    //   use: { ...devices['Desktop Safari'] },
    // },
  ],

  webServer: {
    command: process.env.SERVER_CMD || 'npm run dev:server',
    url: 'http://localhost:4000',
    reuse: true,
    timeout: 120000,
  },
});
```

## E2E Test Scenarios

### Public Site Smoke Tests
- Home page loads successfully
- Projects page renders with cards
- Application detail page loads and download links work (with CUSTOM_URL)
- Contact form submission
- Navigation between pages

### Admin CMS Smoke Tests
- Admin login with valid credentials
- Admin setup flow (first-time setup)
- Project CRUD operations (create, edit, delete, restore, permanent)
- Application management (versions, sources, reorder)
- Media upload and delete (with usage tracking)
- Messages page (filter, reply, delete)
- SEO and settings management
- User management and audit logs
- Translation management (bulk overrides, per-locale tabs)

### Authentication Tests
- Login with correct/incorrect credentials
- CSRF token handling on refresh and logout
- Refresh token rotation with reuse-revocation
- Rate limiting on login attempts
- Password change session revocation

### Analytics and SEO Tests
- Pageview tracking via analytics endpoint
- Sitemap and robots.txt generation
- SEO route overrides and deletion

## Running E2E Tests

```powershell
# With dev server running on port 4000
npm.cmd run test:e2e

# With custom base URL
PLAYWRIGHT_BASE_URL=http://localhost:3000 npm.cmd run test:e2e

# Headless mode
PLAYWRIGHT_HEADLESS=true npm.cmd run test:e2e
```

## Report
After test run, view the HTML report:
```powershell
npx.cmd playwright report
```