import { expect, test, type Page } from '@playwright/test';
import {
  BASE_USE,
  CORE_SIZES,
  FIXED_NOW,
  THEMES,
  gotoView,
  mainRegion,
  openCompose,
  openDemo,
  openPalette,
  openLabelDialog,
  openThread,
  settle,
} from './helpers';

test.use({ ...BASE_USE, reducedMotion: 'reduce' });

const SNAPSHOT = { maxDiffPixelRatio: 0.01, animations: 'disabled' as const, caret: 'hide' as const };

const dynamic = (page: Page) => [page.locator('time'), page.locator('img'), page.locator('iframe')];

const scenes: { name: string; show: (page: Page) => Promise<void> }[] = [
  { name: 'inbox', show: async () => {} },
  { name: 'thread', show: async (page) => void (await openThread(page)) },
  { name: 'compose', show: async (page) => void (await openCompose(page)) },
  { name: 'palette', show: (page) => openPalette(page) },
  { name: 'settings', show: async (page) => void (await openLabelDialog(page)) },
  { name: 'automations', show: (page) => gotoView(page, 'automations') },
  {
    name: 'empty-search',
    show: async (page) => {
      await page.locator('#search-input').fill('zzzz-nothing-matches-this');
      await expect(mainRegion(page).getByText('No messages')).toBeVisible();
    },
  },
];

for (const [sizeName, size] of [['mobile', CORE_SIZES.mobile], ['laptop', CORE_SIZES.laptop]] as const) {
  for (const theme of THEMES) {
    test.describe(`${sizeName} ${theme} snapshots`, () => {
      test.beforeEach(async ({ page }) => {
        await page.clock.setFixedTime(FIXED_NOW);
        await openDemo(page, { size, theme });
      });

      for (const scene of scenes) {
        test(scene.name, async ({ page }) => {
          await scene.show(page);
          await settle(page);
          await expect(page).toHaveScreenshot(`${scene.name}-${sizeName}-${theme}.png`, { ...SNAPSHOT, mask: dynamic(page) });
        });
      }
    });
  }
}
