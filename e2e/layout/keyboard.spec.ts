import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  AA_NON_TEXT,
  ALL_VIEWS,
  BASE_USE,
  CORE_SIZES,
  assistantPanel,
  composeDialog,
  emailRows,
  gotoView,
  mainRegion,
  openAssistant,
  openDemo,
  openThread,
  paletteDialog,
  resetFocus,
  settingsDialog,
  sidebar,
  sidebarNav,
  tabWalk,
  threadHeading,
  toastRegion,
  type FocusState,
} from './helpers';

test.use({ ...BASE_USE, viewport: CORE_SIZES.laptop });

const TRAP_PROBE_PRESSES = 40;

function expectGoodStops(stops: FocusState[], context: string): void {
  for (const stop of stops) {
    expect.soft(stop.indicator.kind, `${context}: ${stop.desc} has no focus indicator`).not.toBe('none');
    expect.soft(stop.indicator.contrast, `${context}: ${stop.desc} focus indicator (${stop.indicator.kind}) contrast`).toBeGreaterThanOrEqual(AA_NON_TEXT);
    expect.soft(stop.obscuredBy, `${context}: ${stop.desc} is covered while focused`).toBeNull();
    expect.soft(stop.inViewport, `${context}: ${stop.desc} is not fully on screen while focused`).toBe(true);
  }
}

async function expectTrapped(page: Page, dialog: Locator, context: string): Promise<void> {
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < TRAP_PROBE_PRESSES; i += 1) {
      await page.keyboard.press(key);
      const inside = await dialog.evaluate((el) => el.contains(document.activeElement));
      expect.soft(inside, `${context}: ${key} #${i + 1} left the dialog`).toBe(true);
      if (!inside) return;
    }
  }
}

async function expectFocusReturns(page: Page, trigger: Locator, open: () => Promise<void>, dialog: Locator, context: string): Promise<void> {
  await trigger.focus();
  await open();
  await expect(dialog).toBeVisible();
  await expectTrapped(page, dialog, context);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger, `${context}: focus returns to what opened it`).toBeFocused();
}

test.describe('tab order per view', () => {
  for (const view of ALL_VIEWS) {
    test(`${view}: Tab cycles the whole page with a visible, unobscured focus indicator`, async ({ page }) => {
      await openDemo(page);
      await gotoView(page, view);
      await resetFocus(page);
      const walk = await tabWalk(page);
      expect(walk.wrapped, `${view}: Tab never wrapped after ${walk.stops.length} stops (focus trap)`).toBe(true);
      expect(walk.stops.some((stop) => stop.desc.includes('Toggle theme')), `${view}: header controls are reachable`).toBe(true);
      expect(walk.stops.some((stop) => stop.desc.includes('Commands')), `${view}: sidebar controls are reachable`).toBe(true);
      expectGoodStops(walk.stops, view);
    });
  }

  test('thread: Tab cycles the whole page with a visible, unobscured focus indicator', async ({ page }) => {
    await openDemo(page);
    await openThread(page);
    await resetFocus(page);
    const walk = await tabWalk(page);
    expect(walk.wrapped, 'thread: Tab wraps').toBe(true);
    expect(walk.stops.some((stop) => stop.desc.includes('Reply')), 'thread: reply is reachable').toBe(true);
    expectGoodStops(walk.stops, 'thread');
  });

  for (const target of ['inbox', 'thread'] as const) {
    test(`${target}: Shift+Tab visits exactly the reverse of Tab`, async ({ page }) => {
      await openDemo(page);
      if (target === 'thread') await openThread(page);
      await resetFocus(page);
      const forward = await tabWalk(page);
      await resetFocus(page);
      const backward = await tabWalk(page, { reverse: true });
      expect(backward.stops.map((stop) => stop.desc), `${target}: reverse order`).toEqual(forward.stops.map((stop) => stop.desc).reverse());
    });
  }

  test('tablet width without the sidebar still reaches every tab bar destination by keyboard', async ({ page }) => {
    await openDemo(page, { size: CORE_SIZES.tablet });
    await resetFocus(page);
    const walk = await tabWalk(page);
    expect(walk.wrapped, 'tablet: Tab wraps').toBe(true);
    for (const name of ['Inbox', 'Sent', 'Waiting', 'Snoozed', 'Cleanup']) {
      expect(walk.stops.some((stop) => stop.desc.includes(`"${name}`)), `tablet: ${name} tab reachable`).toBe(true);
    }
    expectGoodStops(walk.stops, 'tablet');
  });
});

test.describe('keyboard-only walkthrough', () => {
  test('every sidebar destination opens with Enter and nothing needs a mouse', async ({ page }) => {
    await openDemo(page);
    const labels: Record<string, RegExp> = {
      sent: /^Sent/,
      cleanup: /^Cleanup/,
      waiting: /^Waiting on reply/,
      snoozed: /^Snoozed/,
      insights: /^Insights/,
      automations: /^Automations/,
      inbox: /^Inbox/,
    };
    for (const [view, name] of Object.entries(labels)) {
      const button = sidebarNav(page).getByRole('button', { name });
      await resetFocus(page);
      let reached = false;
      for (let i = 0; i < 60 && !reached; i += 1) {
        await page.keyboard.press('Tab');
        reached = await button.evaluate((el) => el === document.activeElement);
      }
      expect(reached, `${view}: reached the sidebar button by Tab`).toBe(true);
      await page.keyboard.press('Enter');
      await expect(button).toHaveAttribute('aria-current', 'page');
    }
  });

  test('opening a thread with Enter and leaving with Escape puts focus back on that row', async ({ page }) => {
    await openDemo(page);
    const row = emailRows(page).nth(2);
    await row.focus();
    await page.keyboard.press('Enter');
    await expect(threadHeading(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(threadHeading(page)).toBeHidden();
    await expect(emailRows(page).nth(2), 'focus lands on the row that was opened').toBeFocused();
  });

  test('j and k move the selection and the opened thread receives focus', async ({ page }) => {
    await openDemo(page);
    await page.keyboard.press('j');
    await expect(threadHeading(page)).toBeVisible();
    const focusInsideMain = await mainRegion(page).evaluate((el) => el.contains(document.activeElement));
    expect(focusInsideMain, 'focus moves into the opened thread').toBe(true);
  });
});

test.describe('dialogs', () => {
  test('command palette traps focus and Escape restores it', async ({ page }) => {
    await openDemo(page);
    await expectFocusReturns(page, page.getByRole('button', { name: 'Toggle theme' }), () => page.keyboard.press('Control+k'), paletteDialog(page), 'palette');
  });

  test('assistant settings traps focus and Escape restores it', async ({ page }) => {
    await openDemo(page);
    await openAssistant(page);
    const trigger = assistantPanel(page).getByRole('button', { name: 'Assistant settings' });
    await expectFocusReturns(page, trigger, () => page.keyboard.press('Enter'), settingsDialog(page), 'settings');
  });

  test('keyboard shortcuts help traps focus and Escape restores it', async ({ page }) => {
    await openDemo(page);
    const trigger = page.getByRole('button', { name: 'Toggle theme' });
    await expectFocusReturns(page, trigger, () => page.keyboard.press('?'), page.getByRole('dialog', { name: 'Keyboard shortcuts' }), 'shortcuts');
  });

  test('snooze dialog traps focus and Escape restores it', async ({ page }) => {
    await openDemo(page);
    await openThread(page);
    const trigger = mainRegion(page).getByRole('button', { name: 'Snooze' });
    await expectFocusReturns(page, trigger, () => page.keyboard.press('Enter'), page.getByRole('dialog', { name: 'Snooze' }), 'snooze');
  });

  test('compose is not a trap and Escape returns focus to the compose button', async ({ page }) => {
    await openDemo(page);
    const trigger = sidebar(page).getByRole('button', { name: /^Compose/ });
    await trigger.focus();
    await page.keyboard.press('Enter');
    await expect(composeDialog(page)).toBeVisible();
    const walk = await tabWalk(page, { max: 200 });
    const outside = walk.stops.filter((stop) => !stop.inDialog);
    expect(walk.wrapped, 'Tab wraps with compose open').toBe(true);
    expect(outside.length, 'Tab can leave the non-modal compose window').toBeGreaterThan(0);
    await composeDialog(page).getByPlaceholder('Write your message').focus();
    await page.keyboard.press('Escape');
    await expect(composeDialog(page)).toBeHidden();
    await expect(trigger, 'focus returns to the compose button').toBeFocused();
  });
});

test.describe('ARIA wiring', () => {
  test('every expanded control points at an element that exists', async ({ page }) => {
    await openDemo(page);
    await openThread(page);
    const triggers = page.locator('[aria-haspopup="menu"]:visible');
    const count = await triggers.count();
    expect(count, 'menu triggers on the thread view').toBeGreaterThan(0);
    for (let i = 0; i < count; i += 1) {
      const trigger = triggers.nth(i);
      await trigger.focus();
      await expect(trigger).toHaveAttribute('aria-expanded', 'false');
      await page.keyboard.press('Enter');
      await expect(trigger).toHaveAttribute('aria-expanded', 'true');
      const controls = await trigger.getAttribute('aria-controls');
      expect(controls, 'expanded trigger names what it controls').toBeTruthy();
      await expect(page.locator(`[id="${controls}"]`)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(trigger).toHaveAttribute('aria-expanded', 'false');
      await expect(trigger, 'focus returns to the menu trigger').toBeFocused();
    }
    const dangling = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[aria-expanded="true"][aria-controls]'))
        .filter((el) => (el.getAttribute('aria-controls') ?? '').split(/\s+/).some((id) => !document.getElementById(id)))
        .map((el) => el.outerHTML.slice(0, 120))
    );
    expect(dangling, 'expanded controls with missing targets').toEqual([]);
  });

  test('inbox category tabs are wired to a tab panel', async ({ page }) => {
    await openDemo(page);
    const tabs = page.getByRole('tab');
    const count = await tabs.count();
    expect(count, 'inbox category tabs').toBeGreaterThan(0);
    for (let i = 0; i < count; i += 1) {
      const controls = await tabs.nth(i).getAttribute('aria-controls');
      expect(controls, `tab ${i} has aria-controls`).toBeTruthy();
      await expect(page.locator(`[id="${controls}"]`)).toHaveAttribute('role', 'tabpanel');
    }
  });

  test('the palette combobox keeps aria-activedescendant on a real option', async ({ page }) => {
    await openDemo(page);
    await page.keyboard.press('Control+k');
    const combo = paletteDialog(page).getByRole('combobox');
    for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp']) {
      await page.keyboard.press(key);
      const active = await combo.getAttribute('aria-activedescendant');
      await expect(page.locator(`[id="${active}"]`)).toHaveAttribute('aria-selected', 'true');
    }
    await combo.fill('zzzz-no-match');
    await expect(combo).not.toHaveAttribute('aria-activedescendant');
  });

  test('every button, link and field has an accessible name', async ({ page }) => {
    await openDemo(page);
    for (const role of ['button', 'link', 'textbox', 'checkbox', 'combobox', 'tab'] as const) {
      const items = page.getByRole(role);
      const count = await items.count();
      for (let i = 0; i < count; i += 1) {
        const item = items.nth(i);
        if (!(await item.isVisible())) continue;
        await expect.soft(item, `${role} #${i} needs a name`).toHaveAccessibleName(/\S/);
      }
    }
  });

  test('per-row actions have names that say which email they act on', async ({ page }) => {
    await openDemo(page);
    const rows = await emailRows(page).count();
    for (const name of ['Star', 'Unstar']) {
      const count = await page.getByRole('button', { name, exact: true }).count();
      expect(count, `${count} buttons are all called "${name}" across ${rows} rows`).toBeLessThanOrEqual(1);
    }
    const checkboxNames = await page.getByRole('checkbox').evaluateAll((boxes) => boxes.map((box) => box.getAttribute('aria-label')));
    expect(new Set(checkboxNames).size, 'row checkbox names are unique').toBe(checkboxNames.length);
  });

  test('toasts are announced through a live region that exists before they appear', async ({ page }) => {
    await openDemo(page);
    const liveBefore = await page.locator('[aria-live="polite"], [aria-live="assertive"]').count();
    expect(liveBefore, 'a live region is present before any toast').toBeGreaterThan(0);
    await openThread(page);
    await page.keyboard.press('e');
    const toast = toastRegion(page).getByText('Archived');
    await expect(toast).toBeVisible();
    const live = await toast.evaluate((el) => el.closest('[aria-live]')?.getAttribute('aria-live') ?? null);
    expect(['polite', 'assertive'], 'toast sits in a live region').toContain(live);
  });
});

test.describe('forced colors', () => {
  test.use({ forcedColors: 'active' });

  test('every focus stop keeps an outline, the only indicator forced colors preserve', async ({ page }) => {
    await openDemo(page);
    await resetFocus(page);
    const walk = await tabWalk(page);
    const weak = walk.stops.filter((stop) => stop.indicator.kind !== 'outline').map((stop) => `${stop.desc} (${stop.indicator.kind})`);
    expect(weak, 'focus stops that rely on box-shadow, border or nothing').toEqual([]);
  });
});
