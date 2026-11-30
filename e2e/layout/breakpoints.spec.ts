import { expect, test, type Page } from '@playwright/test';
import {
  BASE_USE,
  SCOPES,
  assistantPanel,
  composeDialog,
  emailRows,
  expectCleanLayout,
  mainRegion,
  openCompose,
  openDemo,
  rectOf,
  GUTTER_PX,
  RAIL_WIDTH_PX,
  SIDEBAR_WIDTH_PX,
  menuButton,
  sidebar,
  sidebarNav,
  sweepSize,
} from './helpers';

test.use(BASE_USE);

const COMPOSE_FLOAT_WIDTH_PX = 540;
const COMPOSE_EDGE_GAP_PX = 16;
const MIN_MAIN_WIDTH_PX = 400;
const MIN_SUBJECT_WIDTH_PX = 120;

const senderColumnWidth = (page: Page) => emailRows(page).first().locator('span[dir="auto"]').first().evaluate((el) => el.getBoundingClientRect().width);

test('the sidebar is a drawer below 768px, a 72px rail up to 1023px and 256px from 1024px', async ({ page }) => {
  await openDemo(page, { size: sweepSize(767) });
  await expect(sidebar(page)).toBeHidden();
  await expect(menuButton(page)).toBeVisible();
  await expectCleanLayout(page, '767px with the drawer closed');

  for (const width of [768, 1023]) {
    await page.setViewportSize(sweepSize(width));
    await expect(sidebarNav(page)).toBeVisible();
    const rail = await rectOf(sidebar(page));
    expect(rail.width, `rail width at ${width}px`).toBeCloseTo(RAIL_WIDTH_PX, 0);
    expect(rail.x, `rail is flush left at ${width}px`).toBe(0);
    await expectCleanLayout(page, `${width}px with the rail`);
  }

  await page.setViewportSize(sweepSize(1024));
  await expect(sidebarNav(page)).toBeVisible();
  const full = await rectOf(sidebar(page));
  expect(full.width, 'sidebar width at 1024px').toBeCloseTo(SIDEBAR_WIDTH_PX, 0);
  expect(full.x, 'sidebar is flush left').toBe(0);
  await expectCleanLayout(page, '1024px after the flip');

  await page.setViewportSize(sweepSize(1023));
  expect((await rectOf(sidebar(page))).width, 'rail width after flipping back').toBeCloseTo(RAIL_WIDTH_PX, 0);
  await expectCleanLayout(page, '1023px after flipping back');
});

test('nothing flips between 768 and 769px', async ({ page }) => {
  const widths = [768, 769];
  const measured: { sender: number; rail: number; rowHeight: number }[] = [];
  await openDemo(page, { size: sweepSize(widths[0]) });
  for (const width of widths) {
    await page.setViewportSize(sweepSize(width));
    await expect(sidebarNav(page)).toBeVisible();
    measured.push({
      sender: await senderColumnWidth(page),
      rail: (await rectOf(sidebar(page))).width,
      rowHeight: (await rectOf(emailRows(page).first())).height,
    });
    await expectCleanLayout(page, `${width}px`);
  }
  expect(measured[1], '769px matches 768px').toEqual(measured[0]);
});

test('the assistant opens by default only from 1024px and leaves the main column usable', async ({ page }) => {
  await openDemo(page, { size: sweepSize(1023) });
  await expect(assistantPanel(page)).toBeHidden();

  await openDemo(page, { size: sweepSize(1024) });
  await expect(assistantPanel(page)).toBeVisible();
  const panel = await rectOf(assistantPanel(page));
  const main = await rectOf(mainRegion(page));
  expect(panel.right, 'assistant keeps the right gutter').toBeCloseTo(1024 - GUTTER_PX, 0);
  expect(main.right, `main column ends at ${Math.round(main.right)}px, assistant starts at ${Math.round(panel.x)}px`).toBeLessThanOrEqual(panel.x + 1);
  expect(main.width, 'main column width with sidebar and assistant open').toBeGreaterThanOrEqual(MIN_MAIN_WIDTH_PX);
  const subjectWidth = await emailRows(page).first().locator('span[dir="auto"]').nth(1).evaluate((el) => el.getBoundingClientRect().width);
  expect(subjectWidth, 'subject column width at 1024px with the assistant open').toBeGreaterThanOrEqual(MIN_SUBJECT_WIDTH_PX);
  await expectCleanLayout(page, '1024px with the assistant open');
});

test('compose turns from a full-width sheet into a floating window at 640px', async ({ page }) => {
  await openDemo(page, { size: { width: 639, height: 812 } });
  await openCompose(page);
  const sheet = await rectOf(composeDialog(page));
  expect(sheet.width, 'compose width at 639px').toBeCloseTo(639, 0);
  expect(sheet.x, 'compose starts at the left edge at 639px').toBeCloseTo(0, 0);
  expect(sheet.bottom, 'compose sits on the bottom edge').toBeCloseTo(812, 0);

  await page.setViewportSize({ width: 640, height: 812 });
  const floating = await rectOf(composeDialog(page));
  expect(floating.width, 'compose width at 640px').toBeCloseTo(Math.min(COMPOSE_FLOAT_WIDTH_PX, 640 - 2 * COMPOSE_EDGE_GAP_PX), 0);
  expect(floating.right, 'compose keeps its right gap at 640px').toBeLessThanOrEqual(640 - COMPOSE_EDGE_GAP_PX + 1);
  expect(floating.x, 'compose does not spill off the left edge at 640px').toBeGreaterThanOrEqual(0);
  await expectCleanLayout(page, 'compose at 640px', SCOPES.compose);
});

test('main column, sidebar and assistant add up to the viewport at every desktop boundary', async ({ page }) => {
  await openDemo(page, { size: sweepSize(1024) });
  for (const width of [1024, 1025, 1280, 1440, 1920, 2560]) {
    await page.setViewportSize(sweepSize(width));
    const rail = await rectOf(sidebar(page));
    const main = await rectOf(mainRegion(page));
    const panel = (await assistantPanel(page).isVisible()) ? (await rectOf(assistantPanel(page))).width : 0;
    const gutters = GUTTER_PX * (panel > 0 ? 2 : 1);
    expect(Math.round(rail.width + main.width + panel + gutters), `columns at ${width}px`).toBe(width);
  }
});
