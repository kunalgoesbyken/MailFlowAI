import type { Page } from '@playwright/test';
import {
  composer,
  detailHeading,
  expect,
  goTo,
  isDesktop,
  openEmail,
  openPalette,
  palette,
  paletteInput,
  paletteOption,
  sidebar,
  test,
  toast,
  xssMarker,
} from '../fixtures';
import { hasSidebar, isDesktopWidth, menuButton, openNavDrawer } from '../layout/helpers';

const options = (page: Page) => palette(page).getByRole('option');
const activeOption = (page: Page) => palette(page).locator('[role="option"][aria-selected="true"]');
const status = (page: Page) => palette(page).getByRole('status');

test.describe('command palette', () => {
  test('Ctrl+K opens with focus in the search box and Ctrl+K again closes it', async ({ demoPage: page }) => {
    await openPalette(page);
    await expect(paletteInput(page)).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Control+KeyK');
    await expect(palette(page)).toBeHidden();
  });

  test('the Commands button in the sidebar opens it too', async ({ demoPage: page }) => {
    test.skip(!isDesktop(page), 'the Commands button lives in the desktop sidebar');
    await sidebar(page).getByRole('button', { name: /^Commands/ }).click();
    await expect(paletteInput(page)).toBeFocused();
  });

  test('Escape closes it and leaves the page usable', async ({ demoPage: page }) => {
    await openPalette(page);
    await page.keyboard.press('Escape');
    await expect(palette(page)).toBeHidden();
    await page.keyboard.press('c');
    await expect(composer(page)).toBeVisible();
  });

  test('filtering ranks the matching command first and Enter runs it', async ({ demoPage: page }) => {
    await openPalette(page);
    await paletteInput(page).fill('insights');
    await expect(activeOption(page)).toContainText('Go to Insights');
    await page.keyboard.press('Enter');
    await expect(palette(page)).toBeHidden();
    await expect(page.getByRole('region', { name: 'Insights' })).toBeVisible();
  });

  test('arrow keys move the highlight and wrap at both ends', async ({ demoPage: page }) => {
    await openPalette(page);
    const count = await options(page).count();
    expect(count).toBeGreaterThan(2);
    await expect(options(page).first()).toHaveAttribute('aria-selected', 'true');
    await expect(paletteInput(page)).toHaveAttribute('aria-activedescendant', (await options(page).first().getAttribute('id')) ?? '');
    await page.keyboard.press('ArrowDown');
    await expect(options(page).nth(1)).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await expect(options(page).last()).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowDown');
    await expect(options(page).first()).toHaveAttribute('aria-selected', 'true');
    await expect(paletteInput(page)).toHaveAttribute('aria-activedescendant', (await options(page).first().getAttribute('id')) ?? '');
  });

  test('typing resets the highlight to the first result', async ({ demoPage: page }) => {
    await openPalette(page);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await paletteInput(page).pressSequentially('go');
    await expect(options(page).first()).toHaveAttribute('aria-selected', 'true');
  });

  test('no results says so, and Enter and arrows do nothing', async ({ demoPage: page }) => {
    await openPalette(page);
    await paletteInput(page).fill('zzqqxxnothing');
    await expect(options(page)).toHaveCount(0);
    await expect(status(page)).toHaveText('No matching commands or emails');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(palette(page)).toBeVisible();
  });

  test('a 5000 character query does not hang or crash', async ({ demoPage: page }) => {
    await openPalette(page);
    await paletteInput(page).fill('a'.repeat(5000));
    await expect(status(page)).toHaveText(/No matching commands or emails|\d+ results/);
  });

  test('typed HTML never runs', async ({ demoPage: page }) => {
    await openPalette(page);
    await paletteInput(page).fill('<img src=x onerror="window.__mfXss=1">');
    await expect(status(page)).toBeAttached();
    expect(await xssMarker(page)).toBeNull();
  });

  test('loaded emails are searchable and Enter opens the thread', async ({ demoPage: page }) => {
    await openPalette(page);
    await paletteInput(page).fill('hike');
    const email = paletteOption(page, 'Saturday hike?');
    await expect(email).toContainText('Leo Park');
    await expect(email).toContainText('Email');
    await email.click();
    await expect(detailHeading(page, 'Saturday hike?')).toBeVisible();
  });

  test('opening a sent email from the palette switches to the Sent view', async ({ demoPage: page }) => {
    await goTo(page, 'sent');
    await goTo(page, 'inbox');
    await openPalette(page);
    await paletteInput(page).fill('Handoff notes');
    await paletteOption(page, 'Handoff notes for the joinery site').click();
    await expect(detailHeading(page, 'Handoff notes for the joinery site')).toBeVisible();
    if (isDesktop(page)) await expect(sidebar(page).getByRole('button', { name: /^Sent/ })).toHaveAttribute('aria-current', 'page');
  });

  test('message commands only appear when a message is open', async ({ demoPage: page }) => {
    await openPalette(page);
    await paletteInput(page).fill('Reply');
    await expect(paletteOption(page, /^Reply/)).toHaveCount(0);
    await page.keyboard.press('Escape');
    await openEmail(page, 'Saturday hike?');
    await openPalette(page);
    await paletteInput(page).fill('Reply');
    await paletteOption(page, /^Reply/).first().click();
    await expect(composer(page).getByPlaceholder('Subject')).toHaveValue('Re: Saturday hike?');
  });

  test('Apply label lists the labels you can apply, never system ones', async ({ demoPage: page }) => {
    await openEmail(page, 'Saturday hike?');
    await openPalette(page);
    await paletteInput(page).fill('Apply label');
    await paletteOption(page, 'Apply label...').click();
    await expect(options(page)).toHaveText([/^Hiking/, /^Receipts/, /^Travel/]);
  });

  test('Apply label with no labels explains and closes', async ({ demoPage: page }) => {
    const isCompact = !isDesktopWidth(page);
    if (isCompact && hasSidebar(page)) await menuButton(page).click();
    else if (isCompact) await openNavDrawer(page);
    const labelsRegion = sidebar(page).getByRole('region', { name: 'Labels' });
    for (const name of ['Hiking', 'Receipts', 'Travel']) {
      await labelsRegion.getByRole('button', { name: `More actions for ${name}` }).click();
      await page.getByRole('menuitem', { name: 'Delete' }).click();
      await page.getByRole('dialog', { name: `Delete label “${name}”?` }).getByRole('button', { name: 'Delete label' }).click();
      await expect(labelsRegion.getByRole('button', { name, exact: true })).toHaveCount(0);
    }
    if (isCompact) await page.keyboard.press('Escape');
    await openEmail(page, 'Saturday hike?');
    await openPalette(page);
    await paletteInput(page).fill('Apply label');
    await paletteOption(page, 'Apply label...').click();
    await expect(toast(page, 'You have no labels yet')).toBeVisible();
    await expect(palette(page)).toBeHidden();
  });

  test('Backspace on an empty nested list goes back to the top level', async ({ demoPage: page }) => {
    await openPalette(page);
    await paletteInput(page).fill('Go to label');
    await paletteOption(page, 'Go to label...').click();
    await expect(paletteInput(page)).toHaveAttribute('placeholder', 'Filter...');
    await page.keyboard.press('Backspace');
    await expect(paletteInput(page)).toHaveAttribute('placeholder', 'Type a command or search your email');
  });

  test('single-key shortcuts are typed into the palette instead of firing', async ({ demoPage: page }) => {
    await openPalette(page);
    await page.keyboard.type('cj?');
    await expect(paletteInput(page)).toHaveValue('cj?');
    await expect(composer(page)).toHaveCount(0);
    await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toHaveCount(0);
  });

  test('the palette opens over an open composer and closing it keeps the draft', async ({ demoPage: page }) => {
    await page.keyboard.press('c');
    await composer(page).getByPlaceholder('Subject').fill('Keep me');
    await openPalette(page);
    await page.keyboard.press('Escape');
    await expect(composer(page).getByPlaceholder('Subject')).toHaveValue('Keep me');
  });

  test('hovering an option moves the highlight to it', async ({ demoPage: page }) => {
    test.skip(!isDesktop(page), 'hover needs a fine pointer');
    await openPalette(page);
    await options(page).nth(2).hover();
    await expect(options(page).nth(2)).toHaveAttribute('aria-selected', 'true');
  });
});
