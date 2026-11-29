import { expect, test, type Page } from '@playwright/test';
import {
  ALL_VIEWS,
  BASE_USE,
  CORE_SIZES,
  DEMO_PATH,
  composeDialog,
  decodedLuminance,
  gotoView,
  installProbe,
  mainRegion,
  mockAi,
  openAssistant,
  openCompose,
  openDemo,
  openPalette,
  openLabelDialog,
  openThread,
  probe,
  setAppTheme,
  waitForInbox,
} from './helpers';

test.use(BASE_USE);

const DARK_SURFACE_MAX_LUMINANCE = 0.05;
const DARK_SCREEN_MAX_MEAN = 0.15;

const luminanceOf = (page: Page, color: string) =>
  page.evaluate((value) => {
    const ctx = document.createElement('canvas').getContext('2d')!;
    ctx.fillStyle = value;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    const linear = (c: number) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
    return a === 0 ? 1 : 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  }, color);

for (const path of [DEMO_PATH, '/']) {
  for (const size of [CORE_SIZES.mobile, CORE_SIZES.laptop]) {
    test(`${path} at ${size.width}px paints dark on the very first frame`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.emulateMedia({ colorScheme: 'dark' });
      await installProbe(page);
      await mockAi(page);
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      const early = await page.screenshot();
      await expect.poll(() => probe.firstFrame(page)).not.toBeNull();
      const frame = (await probe.firstFrame(page))!;
      expect(frame.dark, 'dark class present on the first frame').toBe(true);
      const backdrop = (await luminanceOf(page, frame.html)) < 1 ? frame.html : frame.body;
      expect(await luminanceOf(page, backdrop), `first-frame backdrop ${frame.html} / ${frame.body}`).toBeLessThanOrEqual(DARK_SURFACE_MAX_LUMINANCE);
      expect(await decodedLuminance(page, early), 'mean screen brightness at first paint (DOMContentLoaded)').toBeLessThanOrEqual(DARK_SCREEN_MAX_MEAN);
    });
  }
}

test('a dark choice made in the app survives reload on a light system with no light flash', async ({ page }) => {
  await page.setViewportSize(CORE_SIZES.laptop);
  await openDemo(page, { theme: 'light' });
  await setAppTheme(page, 'dark');
  await page.reload({ waitUntil: 'domcontentloaded' });
  const early = await page.screenshot();
  await waitForInbox(page);
  const frame = (await probe.firstFrame(page))!;
  expect(frame.dark, 'first frame after reload is dark').toBe(true);
  expect(await decodedLuminance(page, early), 'mean brightness right after reload').toBeLessThanOrEqual(DARK_SCREEN_MAX_MEAN);
});

for (const size of [CORE_SIZES.mobile, CORE_SIZES.laptop]) {
  for (const route of ['system', 'toggle'] as const) {
    test(`${size.width}px dark via ${route}: no hard-coded light surfaces in any view or overlay`, async ({ page }) => {
      test.setTimeout(150_000);
      await page.setViewportSize(size);
      await openDemo(page, { theme: route === 'system' ? 'dark' : 'light' });
      if (route === 'toggle') await setAppTheme(page, 'dark');
      for (const view of ALL_VIEWS) {
        await gotoView(page, view);
        expect.soft(await probe.lightSurfaces(page), `${view}: light surfaces in dark mode`).toEqual([]);
      }
      await gotoView(page, 'inbox');
      await openThread(page);
      expect.soft(await probe.lightSurfaces(page), 'thread: light surfaces in dark mode').toEqual([]);
      const frameText = await mainRegion(page).locator('iframe').first().count();
      if (frameText) {
        const color = await mainRegion(page).locator('iframe').first().contentFrame().locator('body').evaluate((body) => getComputedStyle(body).color);
        expect.soft(await luminanceOf(page, color), 'message frame text is light on dark').toBeGreaterThan(0.5);
      }
      await page.getByRole('button', { name: 'Back' }).click();
      await openCompose(page);
      expect.soft(await probe.lightSurfaces(page), 'compose: light surfaces in dark mode').toEqual([]);
      await composeDialog(page).getByRole('button', { name: 'Close', exact: true }).click();
      await openAssistant(page);
      await openLabelDialog(page);
      expect.soft(await probe.lightSurfaces(page), 'settings: light surfaces in dark mode').toEqual([]);
      await page.keyboard.press('Escape');
      await openPalette(page);
      expect.soft(await probe.lightSurfaces(page), 'palette: light surfaces in dark mode').toEqual([]);
    });
  }
}

test('native form controls and scrollbars follow the dark scheme', async ({ page }) => {
  await page.setViewportSize(CORE_SIZES.laptop);
  await openDemo(page, { theme: 'dark' });
  const scheme = await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  expect(scheme, 'color-scheme on the root so native checkboxes and scrollbars turn dark').toContain('dark');
});
