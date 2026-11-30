import { expect, test, type Page } from '@playwright/test';
import {
  ALL_VIEWS,
  BASE_USE,
  CORE_SIZES,
  LANDSCAPE_PHONE,
  SCOPES,
  THEMES,
  WIDTH_SWEEP,
  closeAssistant,
  composeDialog,
  emailRows,
  expectCleanLayout,
  gotoView,
  openAssistant,
  openCompose,
  openDemo,
  openPalette,
  openLabelDialog,
  openThread,
  rectOf,
  setAppTheme,
  sweepSize,
  type Size,
} from './helpers';

test.use(BASE_USE);

async function sweepEveryView(page: Page, label: string): Promise<void> {
  for (const view of ALL_VIEWS) {
    await gotoView(page, view);
    await expectCleanLayout(page, `${label} ${view}`);
  }
  await gotoView(page, 'inbox');
  await openThread(page);
  await expectCleanLayout(page, `${label} thread`);
  await page.getByRole('button', { name: 'Back' }).click();
  await openCompose(page);
  await expectCleanLayout(page, `${label} compose`, SCOPES.compose);
  await composeDialog(page).getByRole('button', { name: 'Close', exact: true }).click();
  await openPalette(page);
  await expectCleanLayout(page, `${label} palette`, SCOPES.modal);
  await page.keyboard.press('Escape');
  await openAssistant(page);
  await expectCleanLayout(page, `${label} assistant`, SCOPES.assistant);
  await openLabelDialog(page);
  await expectCleanLayout(page, `${label} settings`, SCOPES.modal);
  await page.keyboard.press('Escape');
  await closeAssistant(page);
  await expectCleanLayout(page, `${label} assistant closed`);
}

const sweepSizes: { label: string; size: Size }[] = [
  ...WIDTH_SWEEP.map((width) => ({ label: `${width}px`, size: sweepSize(width) })),
  { label: 'landscape phone 812x375', size: LANDSCAPE_PHONE },
];

for (const { label, size } of sweepSizes) {
  test(`every view and overlay lays out cleanly at ${label}`, async ({ page }) => {
    test.setTimeout(180_000);
    await openDemo(page, { size });
    await sweepEveryView(page, label);
  });
}

for (const [name, size] of Object.entries(CORE_SIZES)) {
  for (const theme of THEMES) {
    test(`${name} ${theme} theme set through the app toggle keeps every view clean`, async ({ page }) => {
      test.setTimeout(180_000);
      await openDemo(page, { size, theme: theme === 'dark' ? 'light' : 'dark' });
      await setAppTheme(page, theme);
      await sweepEveryView(page, `${name} ${theme}`);
    });
  }
}

test('the list keeps at least two full rows visible on a landscape phone', async ({ page }) => {
  await openDemo(page, { size: LANDSCAPE_PHONE });
  const row = emailRows(page).first();
  const rowHeight = (await rectOf(row)).height;
  const listHeight = await row.evaluate((el) => {
    let node = el.parentElement;
    while (node && !['auto', 'scroll'].includes(getComputedStyle(node).overflowY)) node = node.parentElement;
    return node ? node.getBoundingClientRect().height : 0;
  });
  expect(listHeight, `list area is ${Math.round(listHeight)}px tall for ${Math.round(rowHeight)}px rows`).toBeGreaterThanOrEqual(rowHeight * 2);
});
