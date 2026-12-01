import { defineConfig } from '@playwright/test';

/**
 * Visual regression over the static Storybook build.
 * Baselines live in visual/__screenshots__ (Git LFS) and are only updated by `npm run test:visual -- --update-snapshots`
 * inside the pinned Playwright container, so fonts/antialiasing match CI exactly.
 */
export default defineConfig({
  testDir: './visual',
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
  fullyParallel: true,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'visual-report' }]],
  // threshold 0.05: per-pixel color tolerance. The default 0.2 is too lenient to notice a one-step palette change.
  expect: { toHaveScreenshot: { threshold: 0.05, maxDiffPixelRatio: 0.0005, animations: 'disabled' } },
  use: {
    baseURL: 'http://127.0.0.1:6006',
    viewport: { width: 1024, height: 768 },
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  webServer: {
    command: 'npx http-server storybook-static -p 6006 -s',
    url: 'http://127.0.0.1:6006/index.json',
    reuseExistingServer: !process.env.CI,
  },
});
