import { expect, test, type Page } from '@playwright/test';
import {
  ALL_VIEWS,
  BASE_USE,
  CORE_SIZES,
  emailRows,
  expectCleanLayout,
  gotoView,
  openDemo,
  openThread,
  rectOf,
  settle,
  type Size,
} from './helpers';

test.use(BASE_USE);

const ROOT_FONT_PX = 24;
const MIN_FONT_PX = 16;

const TEXT_SPACING_CSS = `
* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
p { margin-bottom: 2em !important; }
`;

async function listViewportHeight(page: Page): Promise<number> {
  return emailRows(page).first().evaluate((row) => {
    let node = row.parentElement;
    while (node && !['auto', 'scroll'].includes(getComputedStyle(node).overflowY)) node = node.parentElement;
    return node ? node.getBoundingClientRect().height : 0;
  });
}

async function sweepViews(page: Page, label: string): Promise<void> {
  for (const view of ALL_VIEWS) {
    await gotoView(page, view);
    await expectCleanLayout(page, `${label} ${view}`);
  }
  await gotoView(page, 'inbox');
  await openThread(page);
  await expectCleanLayout(page, `${label} thread`);
}

const zoomCases: { label: string; size: Size; scale: number }[] = [
  { label: '200% zoom of a 1280x800 window', size: { width: 640, height: 400 }, scale: 2 },
  { label: '400% reflow of a 1280x1024 window', size: { width: 320, height: 256 }, scale: 4 },
];

for (const { label, size, scale } of zoomCases) {
  test.describe(label, () => {
    test.use({ viewport: size, deviceScaleFactor: scale });

    test('every view reflows without sideways scrolling or clipped text', async ({ page }) => {
      test.setTimeout(150_000);
      await openDemo(page);
      await sweepViews(page, label);
    });

    test('the message list still shows at least one full row', async ({ page }) => {
      await openDemo(page);
      const rowHeight = (await rectOf(emailRows(page).first())).height;
      const listHeight = await listViewportHeight(page);
      expect(listHeight, `list area ${Math.round(listHeight)}px for ${Math.round(rowHeight)}px rows at ${label}`).toBeGreaterThanOrEqual(rowHeight);
    });
  });
}

for (const [name, size] of [['mobile', CORE_SIZES.mobile], ['laptop', CORE_SIZES.laptop]] as const) {
  test(`${name}: a ${ROOT_FONT_PX}px root font scales text and keeps every view clean`, async ({ page }) => {
    test.setTimeout(150_000);
    await openDemo(page, { size });
    await page.addStyleTag({ content: `html { font-size: ${ROOT_FONT_PX}px !important; }` });
    await settle(page);
    const rowFont = await emailRows(page).first().evaluate((row) => parseFloat(getComputedStyle(row).fontSize));
    expect(rowFont, 'row text follows the root font size (text-sm = 0.875rem)').toBeCloseTo(ROOT_FONT_PX * 0.875, 0);
    await sweepViews(page, `${name} root ${ROOT_FONT_PX}px`);
  });

  test(`${name}: a ${MIN_FONT_PX}px minimum font size keeps every view clean`, async ({ page }) => {
    test.setTimeout(150_000);
    await openDemo(page, { size });
    await page.evaluate((min) => {
      const enforce = () => {
        for (const el of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
          if (parseFloat(getComputedStyle(el).fontSize) < min) el.style.setProperty('font-size', `${min}px`, 'important');
        }
      };
      enforce();
      new MutationObserver(enforce).observe(document.body, { childList: true, subtree: true });
    }, MIN_FONT_PX);
    await settle(page);
    const smallest = await page.evaluate(() =>
      Math.min(...Array.from(document.querySelectorAll('body *')).map((el) => parseFloat(getComputedStyle(el).fontSize)))
    );
    expect(smallest, 'minimum font size applied').toBeGreaterThanOrEqual(MIN_FONT_PX);
    await sweepViews(page, `${name} min font ${MIN_FONT_PX}px`);
  });

  test(`${name}: WCAG 1.4.12 text spacing keeps every view clean`, async ({ page }) => {
    test.setTimeout(150_000);
    await openDemo(page, { size });
    await page.addStyleTag({ content: TEXT_SPACING_CSS });
    await settle(page);
    await sweepViews(page, `${name} text spacing`);
  });
}
