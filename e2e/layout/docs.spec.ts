import { expect, test } from '@playwright/test';
import { BASE_USE, CORE_SIZES, TOUCH_TARGET_PX, WIDTH_SWEEP, expectCleanLayout, installProbe, probe, settle, sweepSize } from './helpers';

test.use(BASE_USE);

const DOC_PATHS = ['/docs', '/docs/features', '/docs/how-it-works', '/docs/self-hosting', '/docs/privacy-and-data', '/docs/shortcuts'];

for (const path of DOC_PATHS) {
  for (const width of WIDTH_SWEEP) {
    test(`${path} lays out cleanly at ${width}px`, async ({ page }) => {
      await page.setViewportSize(sweepSize(width));
      await installProbe(page);
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await settle(page);
      await expectCleanLayout(page, `${path} ${width}px`);
    });
  }

  test(`${path} tap targets are at least 44px on a phone`, async ({ page }) => {
    await page.setViewportSize(CORE_SIZES.mobile);
    await installProbe(page);
    await page.goto(path);
    await settle(page);
    expect(await probe.tapTargets(page, TOUCH_TARGET_PX), 'undersized targets').toEqual([]);
  });
}
