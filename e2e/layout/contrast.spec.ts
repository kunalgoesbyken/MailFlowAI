import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  AAA_TEXT,
  AA_TEXT,
  ALL_VIEWS,
  BASE_USE,
  CORE_SIZES,
  THEMES,
  assistantPanel,
  composeDialog,
  emailRows,
  gotoView,
  openAssistant,
  openCompose,
  openDemo,
  openPalette,
  openLabelDialog,
  openThread,
  probe,
  settle,
  sidebarNav,
  type ContrastFinding,
} from './helpers';

test.use({ ...BASE_USE, viewport: CORE_SIZES.laptop });

const DISABLED_MIN_RATIO = 3;

const describeFindings = (findings: ContrastFinding[]): string[] =>
  findings.map((f) => `${f.desc}: ${f.ratio}:1 < ${f.required}:1 (${f.color} on ${f.background})`);

async function contrastOfLocator(locator: Locator): Promise<ContrastFinding> {
  return locator.evaluate((el) => {
    el.setAttribute('data-contrast-probe', '1');
    const finding = window.__layout.contrastOf('[data-contrast-probe="1"]');
    el.removeAttribute('data-contrast-probe');
    return finding!;
  });
}

async function expectReadable(page: Page, context: string, root = 'body'): Promise<void> {
  expect.soft(describeFindings(await probe.textContrast(page, root)), `${context}: text below WCAG AA`).toEqual([]);
}

for (const theme of THEMES) {
  test.describe(`${theme} contrast`, () => {
    test.beforeEach(async ({ page }) => {
      await openDemo(page, { theme });
    });

    test('all visible text in every view meets AA', async ({ page }) => {
      for (const view of ALL_VIEWS) {
        await gotoView(page, view);
        await expectReadable(page, `${theme} ${view}`);
      }
      await gotoView(page, 'inbox');
      await openThread(page);
      await expectReadable(page, `${theme} thread`);
    });

    test('text inside compose, palette, assistant and settings meets AA', async ({ page }) => {
      await openCompose(page);
      await expectReadable(page, `${theme} compose`, '[role="dialog"][aria-label="Compose email"]');
      await composeDialog(page).getByRole('button', { name: 'Close', exact: true }).click();
      await openAssistant(page);
      await expectReadable(page, `${theme} assistant`, 'aside[aria-label="Assistant"]');
      await openLabelDialog(page);
      await expectReadable(page, `${theme} settings`, '[role="dialog"][data-state="open"]');
      await page.keyboard.press('Escape');
      await openPalette(page);
      await expectReadable(page, `${theme} palette`, '[role="dialog"][data-state="open"]');
    });

    test('placeholders meet AA', async ({ page }) => {
      await openCompose(page);
      await openAssistant(page);
      expect(describeFindings(await probe.placeholderContrast(page)), `${theme}: placeholders`).toEqual([]);
    });

    test('hovered sidebar items and rows keep AA text', async ({ page }) => {
      const nav = sidebarNav(page).getByRole('button', { name: /^Sent/ });
      await nav.hover();
      await settle(page);
      const navFinding = await contrastOfLocator(nav.locator('span').first());
      expect(navFinding.ratio, `${theme} hovered nav item: ${navFinding.color} on ${navFinding.background}`).toBeGreaterThanOrEqual(AA_TEXT);
      const row = emailRows(page).nth(1);
      await row.hover();
      await settle(page);
      expect(describeFindings(await row.evaluate((el) => {
        el.setAttribute('data-contrast-root', '1');
        const findings = window.__layout.textContrast('[data-contrast-root="1"]', false, 0);
        el.removeAttribute('data-contrast-root');
        return findings;
      })), `${theme} hovered row`).toEqual([]);
    });

    test('selected states keep AA text', async ({ page }) => {
      const current = sidebarNav(page).locator('[aria-current="page"]');
      const finding = await contrastOfLocator(current.locator('span').first());
      expect(finding.ratio, `${theme} current nav item`).toBeGreaterThanOrEqual(AA_TEXT);
      const selectedTab = page.locator('[role="tab"][aria-selected="true"]');
      if (await selectedTab.count()) {
        const tab = await contrastOfLocator(selectedTab.first());
        expect(tab.ratio, `${theme} selected category tab`).toBeGreaterThanOrEqual(AA_TEXT);
      }
    });

    test(`disabled controls keep at least ${DISABLED_MIN_RATIO}:1 so their label is still legible`, async ({ page }) => {
      await openAssistant(page);
      const send = assistantPanel(page).getByRole('button', { name: 'Send' });
      await expect(send).toBeDisabled();
      const findings = (await probe.textContrast(page, 'aside[aria-label="Assistant"]', true)).filter((f) => f.ratio < DISABLED_MIN_RATIO);
      expect(describeFindings(findings), `${theme} disabled assistant controls`).toEqual([]);
    });

    test('unread mail is marked by more than colour', async ({ page }) => {
      const weights = await emailRows(page).evaluateAll((rows) =>
        rows.map((row) => ({ weight: Number(getComputedStyle(row.querySelector(':scope > span')!).fontWeight) }))
      );
      const unread = weights.filter((w) => w.weight >= 600);
      const read = weights.filter((w) => w.weight < 600);
      expect(unread.length, `${theme}: demo has unread rows`).toBeGreaterThan(0);
      expect(read.length, `${theme}: demo has read rows`).toBeGreaterThan(0);
      expect(Math.min(...unread.map((w) => w.weight)) - Math.max(...read.map((w) => w.weight)), 'font weight gap between unread and read').toBeGreaterThanOrEqual(200);
    });
  });
}

test.describe('prefers-contrast: more', () => {
  for (const theme of THEMES) {
    test(`${theme}: text reaches ${AAA_TEXT}:1 when more contrast is requested`, async ({ page }) => {
      await page.emulateMedia({ contrast: 'more', colorScheme: theme });
      await openDemo(page);
      const findings = await probe.textContrast(page, '#main-content', false, AAA_TEXT);
      expect(describeFindings(findings), `${theme} text under ${AAA_TEXT}:1 with prefers-contrast: more`).toEqual([]);
    });
  }
});
