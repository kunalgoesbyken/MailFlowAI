import { expect, test } from '@playwright/test';
import {
  BASE_USE,
  CORE_SIZES,
  composeDialog,
  openAssistant,
  openCompose,
  openDemo,
  openPalette,
  openLabelDialog,
  openThread,
  probe,
  toastRegion,
} from './helpers';

test.use({ ...BASE_USE, reducedMotion: 'reduce' });

for (const [name, size] of [['mobile', CORE_SIZES.mobile], ['laptop', CORE_SIZES.laptop]] as const) {
  test.describe(`${name} with reduced motion`, () => {
    test.beforeEach(async ({ page }) => {
      await openDemo(page, { size });
    });

    test('the idle inbox has no running motion', async ({ page }) => {
      expect(await probe.motion(page), 'animations or transitions while idle').toEqual([]);
    });

    test('dialogs, compose and the assistant open without animation', async ({ page }) => {
      await openCompose(page);
      expect.soft(await probe.motion(page), 'compose opening').toEqual([]);
      await composeDialog(page).getByRole('button', { name: 'Close', exact: true }).click();
      await openPalette(page);
      expect.soft(await probe.motion(page), 'palette opening').toEqual([]);
      await page.keyboard.press('Escape');
      await openAssistant(page);
      expect.soft(await probe.motion(page), 'assistant opening').toEqual([]);
      await openLabelDialog(page);
      expect.soft(await probe.motion(page), 'settings opening').toEqual([]);
    });

    test('toasts and the refresh spinner respect reduced motion', async ({ page }) => {
      await openThread(page);
      await page.keyboard.press('e');
      await expect(toastRegion(page).getByText('Archived')).toBeVisible();
      expect.soft(await probe.motion(page), 'toast entering').toEqual([]);
      await page.getByRole('button', { name: 'Refresh' }).click();
      expect.soft(await probe.motion(page), 'refresh in progress').toEqual([]);
    });
  });
}
