import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

interface IndexEntry { id: string; type: 'story' | 'docs'; tags?: string[] }
const index = JSON.parse(readFileSync(new URL('../storybook-static/index.json', import.meta.url), 'utf8')) as {
  entries: Record<string, IndexEntry>;
};
const entries = Object.values(index.entries).filter((e) => !e.tags?.includes('no-visual'));

for (const theme of ['light', 'dark'] as const) {
  for (const entry of entries) {
    test(`${entry.id} [${theme}]`, async ({ page }) => {
      await page.goto(`/iframe.html?id=${entry.id}&viewMode=${entry.type === 'docs' ? 'docs' : 'story'}&globals=theme:${theme}`);
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => document.fonts.ready);
      await expect(page).toHaveScreenshot(`${entry.id}--${theme}.png`, { fullPage: true });
    });
  }
}
