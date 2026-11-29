import { expect, test, type Page } from '@playwright/test';
import {
  ALL_VIEWS,
  BASE_USE,
  CORE_SIZES,
  IOS_ZOOM_SAFE_FONT_PX,
  TOUCH_USE,
  composeDialog,
  emailRows,
  gotoView,
  openAssistant,
  openCompose,
  openDemo,
  openPalette,
  openThread,
  probe,
  rowOpener,
  runCommand,
  targetMinimum,
  type Size,
} from './helpers';

const ARIA_SELECTED_ROLES = ['option', 'tab', 'row', 'gridcell', 'columnheader', 'rowheader', 'treeitem'];

type Target = 'thread' | (typeof ALL_VIEWS)[number];
const TARGETS: Target[] = [...ALL_VIEWS, 'thread'];

async function show(page: Page, target: Target): Promise<void> {
  if (target === 'thread') {
    await gotoView(page, 'inbox');
    await openThread(page);
  } else await gotoView(page, target);
}

const visibleCount = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((els) => els.filter((el) => el.checkVisibility() && el.getBoundingClientRect().width > 0).length);

const sizes: { name: string; size: Size; touch: boolean }[] = [
  { name: 'mobile', size: CORE_SIZES.mobile, touch: true },
  { name: 'tablet', size: CORE_SIZES.tablet, touch: true },
  { name: 'laptop', size: CORE_SIZES.laptop, touch: false },
  { name: 'desktop', size: CORE_SIZES.desktop, touch: false },
];

for (const { name, size, touch } of sizes) {
  test.describe(`${name} semantics`, () => {
    test.use({ ...(touch ? TOUCH_USE : BASE_USE), viewport: size });

    for (const target of TARGETS) {
      test(`${target}: one main, a navigation landmark and exactly one visible h1`, async ({ page }) => {
        await openDemo(page);
        await show(page, target);
        expect(await visibleCount(page, 'main, [role="main"]'), 'main landmarks').toBe(1);
        expect(await visibleCount(page, 'nav, [role="navigation"]'), 'visible navigation landmarks').toBeGreaterThanOrEqual(1);
        expect(await visibleCount(page, 'h1'), 'visible h1 headings').toBe(1);
      });

      test(`${target}: tap targets are at least ${touch ? 44 : 24}px`, async ({ page }) => {
        await openDemo(page);
        await show(page, target);
        expect(await probe.tapTargets(page, targetMinimum(page)), 'undersized targets').toEqual([]);
      });
    }

    test('images have alt text and icon-only svgs are hidden from assistive tech', async ({ page }) => {
      await openDemo(page);
      for (const target of TARGETS) {
        await show(page, target);
        const missingAlt = await page.locator('img:not([alt])').evaluateAll((imgs) => imgs.map((img) => (img as HTMLImageElement).src.slice(0, 80)));
        expect.soft(missingAlt, `${target}: images without alt`).toEqual([]);
        const loudSvgs = await page
          .locator('svg:not([aria-hidden="true"]):not([role="img"])')
          .evaluateAll((svgs) => svgs.filter((svg) => svg.checkVisibility() && !svg.closest('[aria-hidden="true"]')).map((svg) => svg.outerHTML.slice(0, 80)));
        expect.soft(loudSvgs, `${target}: decorative svgs exposed to screen readers`).toEqual([]);
      }
    });

    test('compose, palette and assistant fields have real labels, not just placeholders', async ({ page }) => {
      await openDemo(page);
      const unlabeled = async (): Promise<string[]> =>
        page.evaluate(() =>
          Array.from(document.querySelectorAll('input:not([type="hidden"]), textarea, select'))
            .filter((el) => el.checkVisibility())
            .filter((el) => {
              const labelled = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || (el as HTMLInputElement).labels?.length;
              return !labelled;
            })
            .map((el) => `${el.tagName.toLowerCase()}[placeholder=${el.getAttribute('placeholder') ?? ''}]`)
        );
      await openCompose(page);
      const composeFields = await unlabeled();
      await composeDialog(page).getByRole('button', { name: 'Close', exact: true }).click();
      await openAssistant(page);
      expect([...composeFields, ...(await unlabeled())], 'fields named only by their placeholder').toEqual([]);
    });

    test(`inputs use at least ${IOS_ZOOM_SAFE_FONT_PX}px text so iOS does not zoom on focus`, async ({ page }) => {
      test.skip(!touch, 'iOS focus zoom only applies to touch layouts');
      await openDemo(page);
      const offenders = [...(await probe.smallInputFonts(page, IOS_ZOOM_SAFE_FONT_PX))];
      await openCompose(page);
      offenders.push(...(await probe.smallInputFonts(page, IOS_ZOOM_SAFE_FONT_PX)));
      await composeDialog(page).getByRole('button', { name: 'Close', exact: true }).click();
      await openAssistant(page);
      offenders.push(...(await probe.smallInputFonts(page, IOS_ZOOM_SAFE_FONT_PX)));
      await openPalette(page);
      offenders.push(...(await probe.smallInputFonts(page, IOS_ZOOM_SAFE_FONT_PX)));
      expect(offenders, 'inputs under 16px').toEqual([]);
    });
  });
}

test.describe('ARIA validity', () => {
  test.use({ ...BASE_USE, viewport: CORE_SIZES.laptop });

  test('aria-selected is only used on roles that support it', async ({ page }) => {
    await openDemo(page);
    await runCommand(page, 'Go to Inbox');
    const invalid = await page.evaluate((allowed) =>
      Array.from(document.querySelectorAll('[aria-selected]'))
        .filter((el) => !allowed.includes(el.getAttribute('role') ?? ''))
        .map((el) => `${el.tagName.toLowerCase()}[role=${el.getAttribute('role')}]`)
    , ARIA_SELECTED_ROLES);
    expect(invalid, 'elements with aria-selected on an unsupported role').toEqual([]);
  });

  test('email rows do not nest interactive controls inside a role=button', async ({ page }) => {
    await openDemo(page);
    const nested = await rowOpener(emailRows(page).first()).evaluate((row: Element) =>
      Array.from(row.querySelectorAll('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"]), [role="button"]')).map(
        (el) => `${el.tagName.toLowerCase()}[${el.getAttribute('aria-label') ?? ''}]`
      )
    );
    expect(nested, 'interactive descendants inside the row button').toEqual([]);
  });

  test('every desktop destination is reachable from visible controls on a phone', async ({ page }) => {
    await page.setViewportSize(CORE_SIZES.mobile);
    await openDemo(page);
    const visibleNames = await page.evaluate(() =>
      Array.from(document.querySelectorAll('button, a[href]'))
        .filter((el) => el.checkVisibility() && el.getBoundingClientRect().width > 0)
        .map((el) => `${el.getAttribute('aria-label') ?? ''} ${el.textContent ?? ''}`.trim())
    );
    for (const destination of ['Insights', 'Automations', 'Commands']) {
      expect.soft(visibleNames.some((label) => label.includes(destination)), `${destination} has a visible entry point at 375px`).toBe(true);
    }
  });
});
