import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  BASE_USE,
  CORE_SIZES,
  assistantPanel,
  composeDialog,
  emailRows,
  mainRegion,
  openAssistant,
  openCompose,
  openDemo,
  openPalette,
  openSettings,
  openThread,
  paletteDialog,
  probe,
  rectOf,
  settingsDialog,
  toastRegion,
} from './helpers';

test.use(BASE_USE);

const KEYBOARD_OPEN_HEIGHT_PX = 300;
const MIN_TYPING_AREA_PX = 48;

async function centerOf(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await rectOf(locator);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function topIsInside(layer: Locator, point: { x: number; y: number }): Promise<boolean> {
  return layer.evaluate((el, p) => {
    const hit = document.elementFromPoint(p.x, p.y);
    return !!hit && el.contains(hit);
  }, point);
}

async function archiveWithToast(page: Page): Promise<Locator> {
  await openThread(page);
  await page.keyboard.press('e');
  const toast = toastRegion(page).getByText('Archived');
  await expect(toast).toBeVisible();
  return toast;
}

for (const [name, size] of [['mobile', CORE_SIZES.mobile], ['laptop', CORE_SIZES.laptop]] as const) {
  test.describe(`${name} stacking`, () => {
    test.beforeEach(async ({ page }) => {
      await openDemo(page, { size });
    });

    test('palette over assistant over page, with a live toast, keeps z-order and focus', async ({ page }) => {
      await openAssistant(page);
      const toast = await archiveWithToast(page);
      await openPalette(page);
      const palette = paletteDialog(page);
      const center = await centerOf(palette);
      expect(await topIsInside(palette, center), `palette center is topmost (hit ${await probe.topAt(page, center.x, center.y)})`).toBe(true);
      expect(await topIsInside(assistantPanel(page), await centerOf(assistantPanel(page))), 'assistant is under the modal overlay').toBe(false);
      await expect(palette.getByRole('combobox')).toBeFocused();
      if (await toast.isVisible()) {
        const toastBox = await rectOf(toast);
        const paletteBox = await rectOf(palette);
        const overlapsPalette = toastBox.x < paletteBox.right && toastBox.right > paletteBox.x && toastBox.y < paletteBox.bottom && toastBox.bottom > paletteBox.y;
        expect(overlapsPalette, 'toast does not sit on top of the palette').toBe(false);
      }
      await page.keyboard.press('Escape');
      await expect(palette).toBeHidden();
      await expect(assistantPanel(page)).toBeVisible();
    });

    test('opening the palette from inside the settings dialog stacks and unwinds one layer at a time', async ({ page }) => {
      await openSettings(page);
      const settingsInput = settingsDialog(page).getByRole('textbox').first();
      await settingsInput.focus();
      await page.keyboard.press('Control+k');
      await expect(paletteDialog(page)).toBeVisible();
      expect(await topIsInside(paletteDialog(page), await centerOf(paletteDialog(page))), 'palette is above settings').toBe(true);
      await expect(paletteDialog(page).getByRole('combobox')).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(paletteDialog(page)).toBeHidden();
      await expect(settingsDialog(page), 'Escape closes only the top layer').toBeVisible();
      await expect(settingsInput, 'focus returns into the settings dialog').toBeFocused();
      await page.keyboard.press('Escape');
      await expect(settingsDialog(page)).toBeHidden();
      await expect(assistantPanel(page).getByRole('button', { name: 'Assistant settings' })).toBeFocused();
    });

    test('every fixed element is the topmost thing at its own center', async ({ page }) => {
      const fixed = await page.evaluate(() =>
        Array.from(document.querySelectorAll('body *'))
          .filter((el) => getComputedStyle(el).position === 'fixed' && el.getBoundingClientRect().width > 0 && el.checkVisibility())
          .map((el) => {
            const r = el.getBoundingClientRect();
            const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return { el: `${el.tagName.toLowerCase()} ${el.getAttribute('aria-label') ?? ''}`.trim(), topmost: !!hit && el.contains(hit) };
          })
      );
      expect(fixed.filter((item) => !item.topmost), 'fixed elements hidden under something else').toEqual([]);
    });

    test('a toast never covers navigation or the compose button', async ({ page }) => {
      const toast = await archiveWithToast(page);
      const toastBox = await rectOf(toast);
      const blockers = [page.getByRole('button', { name: 'Compose', exact: true }), page.locator('header').first()];
      for (const blocker of blockers) {
        if (!(await blocker.isVisible())) continue;
        const box = await rectOf(blocker);
        const overlap = Math.max(0, Math.min(toastBox.right, box.right) - Math.max(toastBox.x, box.x)) * Math.max(0, Math.min(toastBox.bottom, box.bottom) - Math.max(toastBox.y, box.y));
        expect(overlap, `toast overlaps ${await blocker.evaluate((el) => el.getAttribute('aria-label') ?? el.tagName)} by px²`).toBe(0);
      }
    });

    test('the focused row is never hidden under a fixed or sticky bar while tabbing', async ({ page }) => {
      const rows = emailRows(page);
      const count = await rows.count();
      await rows.first().focus();
      for (let i = 0; i < Math.min(count, 40); i += 1) {
        const state = await probe.focusState(page);
        expect.soft(state.obscuredBy, `focus on ${state.desc} is covered`).toBeNull();
        expect.soft(state.inViewport, `focus on ${state.desc} is fully on screen`).toBe(true);
        await page.keyboard.press('Tab');
      }
    });
  });
}

test('mobile: list text at the bottom of the scroll is not hidden under the compose button', async ({ page }) => {
  await openDemo(page, { size: CORE_SIZES.mobile });
  await emailRows(page).last().scrollIntoViewIfNeeded();
  await emailRows(page).last().evaluate((row) => {
    let node = row.parentElement;
    while (node && !['auto', 'scroll'].includes(getComputedStyle(node).overflowY)) node = node.parentElement;
    node?.scrollTo({ top: node.scrollHeight });
  });
  const hidden = await probe.coveredText(page, '#main-content', 'button[aria-label="Compose"]');
  expect(hidden, 'list text under the floating compose button').toEqual([]);
});

test('mobile: compose stays usable when the on-screen keyboard shrinks the viewport to 300px', async ({ page }) => {
  await openDemo(page, { size: CORE_SIZES.mobile });
  await openCompose(page);
  const body = composeDialog(page).getByPlaceholder('Write your message');
  await body.focus();
  await page.setViewportSize({ width: CORE_SIZES.mobile.width, height: KEYBOARD_OPEN_HEIGHT_PX });
  const sheet = await rectOf(composeDialog(page));
  const send = await rectOf(composeDialog(page).getByRole('button', { name: 'Send' }));
  const close = await rectOf(composeDialog(page).getByRole('button', { name: 'Close', exact: true }));
  const typing = await rectOf(body);
  expect(sheet.y, 'compose top edge').toBeGreaterThanOrEqual(0);
  expect(close.y, 'close button is on screen').toBeGreaterThanOrEqual(0);
  expect(send.bottom, 'send button is on screen').toBeLessThanOrEqual(KEYBOARD_OPEN_HEIGHT_PX);
  expect(typing.height, 'typing area height with the keyboard open').toBeGreaterThanOrEqual(MIN_TYPING_AREA_PX);
  await expect(body).toBeFocused();
});

test('mobile: compose covers the corner where the compose button floats', async ({ page }) => {
  await openDemo(page, { size: CORE_SIZES.mobile });
  await openCompose(page);
  const sheet = await rectOf(composeDialog(page));
  expect(await topIsInside(composeDialog(page), { x: sheet.right - 28, y: sheet.bottom - 28 }), 'compose is above the floating button corner').toBe(true);
  expect(await topIsInside(mainRegion(page), { x: 4, y: 4 }), 'page above the sheet stays reachable').toBe(true);
});
