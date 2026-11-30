import type { Locator, Page } from '@playwright/test';
import { CANVAS_COLOR } from '../../src/lib/theme-colors';
import {
  DEMO_URL,
  composer,
  detailHeading,
  emailRow,
  emailRows,
  expect,
  fillComposer,
  goTo,
  openComposer,
  openDemo,
  sidebar,
  test,
  toast,
  waitForStartupNotice,
} from '../fixtures';
import { hasSidebar, menuButton, openNavDrawer, paletteDialog, RAIL_WIDTH_PX } from '../layout/helpers';

test.skip(({ isMobile }) => !isMobile, 'touch and small-screen behaviour only');

const touchGesture = async (target: Locator, from: { x: number; y: number }, to: { x: number; y: number }, holdMs: number): Promise<void> => {
  await target.evaluate(
    async (element, { from, to, holdMs }) => {
      const point = (x: number, y: number) => new Touch({ identifier: 1, target: element, clientX: x, clientY: y });
      const fire = (type: string, x: number, y: number, ended = false) =>
        element.dispatchEvent(
          new TouchEvent(type, {
            bubbles: true,
            cancelable: true,
            touches: ended ? [] : [point(x, y)],
            targetTouches: ended ? [] : [point(x, y)],
            changedTouches: [point(x, y)],
          })
        );
      fire('touchstart', from.x, from.y);
      await new Promise((resolve) => setTimeout(resolve, holdMs));
      fire('touchmove', to.x, to.y);
      fire('touchend', to.x, to.y, true);
    },
    { from, to, holdMs }
  );
};

const center = async (target: Locator): Promise<{ x: number; y: number; width: number }> => {
  const box = await target.boundingBox();
  if (!box) throw new Error('element has no box');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, width: box.width };
};

const HIKE = 'Saturday hike?';
const RECEIPTS = 'Two receipts missing for October';
const TRASHED = 'Last chance: free shipping ends tonight';
const SPAM = 'Page one on Google in 7 days, guaranteed';
const DRAFT = 'Notes for Thursday standup';
const SWIPE_STEPS = 8;
const COMMIT_SWIPE_RATIO = 0.6;
const SHORT_SWIPE_RATIO = 0.2;
const PHONE_WIDTH_PX = 360;
const PHONE_HEIGHT_PX = 740;

const holdDrag = async (page: Page, row: Locator, deltaX: number, deltaY = 0): Promise<() => Promise<void>> => {
  await row.scrollIntoViewIfNeeded();
  const box = await row.boundingBox();
  if (!box) throw new Error('row has no box');
  const startX = box.x + box.width / 2;
  const startY = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await send('touchStart', startX, startY);
  for (let step = 1; step <= SWIPE_STEPS; step += 1) {
    await send('touchMove', startX + (deltaX * step) / SWIPE_STEPS, startY + (deltaY * step) / SWIPE_STEPS);
  }
  return async () => {
    await send('touchEnd', startX + deltaX, startY + deltaY);
    await cdp.detach();
  };
};

const dragRow = async (page: Page, row: Locator, deltaX: number, deltaY = 0): Promise<void> => {
  const release = await holdDrag(page, row, deltaX, deltaY);
  await release();
};

const swipeRow = async (page: Page, row: Locator, ratio: number): Promise<void> => {
  const box = await row.boundingBox();
  await dragRow(page, row, (box?.width ?? 0) * ratio);
};

const slidingLayer = (row: Locator): Locator => row.locator('xpath=..');

test.describe('mobile layout', () => {
  test('the sidebar is a closed drawer that the menu button opens and Escape closes', async ({ demoPage: page }) => {
    test.skip(hasSidebar(page), 'phone layout only');
    await expect(sidebar(page)).toBeHidden();
    await menuButton(page).click();
    await expect(sidebar(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sidebar(page)).toBeHidden();
    await expect(menuButton(page)).toBeFocused();
  });

  test('the view strip reaches every view and the command palette without opening the drawer', async ({ demoPage: page }) => {
    test.skip(hasSidebar(page), 'phone layout only');
    const views = page.getByRole('navigation', { name: 'Views' });
    for (const [name, region] of [['Insights', 'Insights'], ['Snoozed', 'Snoozed'], ['Waiting on reply', 'Waiting on reply']] as const) {
      await views.getByRole('button', { name }).click();
      await expect(views.getByRole('button', { name })).toHaveAttribute('aria-current', 'page');
      await expect(page.getByRole('region', { name: region })).toBeVisible();
    }
    await views.getByRole('button', { name: 'Automations' }).click();
    await expect(views.getByRole('button', { name: 'Automations' })).toHaveAttribute('aria-current', 'page');
    await views.getByRole('button', { name: 'Commands' }).click();
    await expect(paletteDialog(page)).toBeVisible();
    await expect(sidebar(page)).toBeHidden();
  });

  test('on a tablet the sidebar is a 72px rail that the menu button expands over the page', async ({ demoPage: page }) => {
    test.skip(!hasSidebar(page), 'tablet layout only');
    const rail = await sidebar(page).boundingBox();
    expect(Math.round(rail?.width ?? 0)).toBe(RAIL_WIDTH_PX);
    await menuButton(page).click();
    const expanded = await sidebar(page).boundingBox();
    expect(expanded?.width ?? 0).toBeGreaterThan(RAIL_WIDTH_PX);
    await page.keyboard.press('Escape');
    await expect.poll(async () => Math.round((await sidebar(page).boundingBox())?.width ?? 0)).toBe(RAIL_WIDTH_PX);
  });

  test('every navigation control and the compose button meet a 44px touch target', async ({ demoPage: page }) => {
    if (!hasSidebar(page)) await openNavDrawer(page);
    for (const button of await sidebar(page).locator('nav').getByRole('button').all()) {
      const box = await button.boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
    if (!hasSidebar(page)) await page.keyboard.press('Escape');
    const compose = await page.getByRole('button', { name: 'Compose', exact: true }).boundingBox();
    expect(compose?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(compose?.height ?? 0).toBeGreaterThanOrEqual(44);
  });

  test('email rows are at least 44px tall for touch', async ({ demoPage: page }) => {
    const box = await emailRows(page).first().boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  });

  test('the page does not scroll sideways', async ({ demoPage: page }) => {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('nothing scrolls sideways at 360px, even in the middle of a swipe', async ({ demoPage: page, browserName }) => {
    test.skip(hasSidebar(page) || browserName !== 'chromium', 'phone layout in Chromium only');
    await page.setViewportSize({ width: PHONE_WIDTH_PX, height: PHONE_HEIGHT_PX });
    const sideways = (): Promise<{ page: number; main: number }> =>
      page.evaluate(() => ({
        page: document.documentElement.scrollWidth - window.innerWidth,
        main: (document.querySelector('#main-content')?.scrollWidth ?? 0) - (document.querySelector('#main-content')?.clientWidth ?? 0),
      }));
    expect(await sideways()).toEqual({ page: 0, main: 0 });

    const finish = await holdDrag(page, emailRow(page, HIKE), PHONE_WIDTH_PX * COMMIT_SWIPE_RATIO);
    expect(await sideways()).toEqual({ page: 0, main: 0 });
    await finish();

    const views = page.getByRole('navigation', { name: 'Views' });
    for (const name of ['Insights', 'Snoozed', 'Waiting on reply', 'Automations']) {
      await views.getByRole('button', { name }).click();
      await expect(views.getByRole('button', { name })).toHaveAttribute('aria-current', 'page');
      expect((await sideways()).page).toBeLessThanOrEqual(0);
    }

    await openComposer(page);
    expect((await sideways()).page).toBeLessThanOrEqual(0);
  });

  test('pinch zoom is not disabled by the viewport meta tag', async ({ demoPage: page }) => {
    const content = (await page.locator('meta[name="viewport"]').getAttribute('content')) ?? '';
    expect(content).toContain('width=device-width');
    expect(content).not.toMatch(/user-scalable\s*=\s*(no|0)/);
    expect(content).not.toMatch(/maximum-scale\s*=\s*1(\.0)?(\s|,|$)/);
  });

  test('the layout opts into safe-area insets so notches do not cover controls', async ({ demoPage: page }) => {
    test.skip(hasSidebar(page), 'the floating compose button is phone-only');
    const content = (await page.locator('meta[name="viewport"]').getAttribute('content')) ?? '';
    expect(content).toContain('viewport-fit=cover');
    const bottom = await page.getByRole('button', { name: 'Compose', exact: true }).evaluate((element) => parseFloat(getComputedStyle(element).bottom));
    expect(bottom).toBeGreaterThanOrEqual(16);
  });
});

test.describe('touch interaction', () => {
  test('tapping a row opens it and the compose button hides while reading', async ({ demoPage: page }) => {
    test.skip(hasSidebar(page), 'the floating compose button is phone-only');
    await emailRow(page, 'Saturday hike?').tap();
    await expect(detailHeading(page, 'Saturday hike?')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Compose', exact: true })).toHaveCount(0);
  });

  test('tapping the row checkbox selects without opening the message', async ({ demoPage: page }) => {
    await page.getByRole('checkbox', { name: 'Select Saturday hike?' }).tap();
    await expect(page.getByRole('toolbar', { name: 'Selected messages' })).toContainText('1 message selected');
    await expect(detailHeading(page, 'Saturday hike?')).toHaveCount(0);
  });

  test('a long press on a row selects it instead of opening it', async ({ demoPage: page }) => {
    const row = emailRow(page, 'Saturday hike?');
    const point = await center(row);
    await touchGesture(row, point, point, 700);
    await expect(page.getByRole('checkbox', { name: 'Select Saturday hike?' })).toBeChecked();
    await expect(detailHeading(page, 'Saturday hike?')).toHaveCount(0);
  });

  test.describe('swipe on rows', () => {
    test.skip(({ browserName }) => browserName !== 'chromium', 'touch swipes are driven through the Chrome DevTools protocol');

    test.beforeEach(async ({ demoPage: page }) => {
      await waitForStartupNotice(page);
    });

    test('a short swipe springs back and leaves the message where it was', async ({ demoPage: page }) => {
      const row = emailRow(page, HIKE);
      await swipeRow(page, row, SHORT_SWIPE_RATIO);
      await expect(row).toBeVisible();
      await expect(slidingLayer(row)).not.toHaveAttribute('style', /translate/);
      await expect(toast(page, /Archived|Moved to trash|Snoozed/)).toHaveCount(0);
    });

    test('swiping right past the threshold archives the message and Undo brings it back', async ({ demoPage: page }) => {
      await swipeRow(page, emailRow(page, HIKE), COMMIT_SWIPE_RATIO);
      await expect(emailRow(page, HIKE)).toHaveCount(0);
      await expect(toast(page, 'Archived')).toBeVisible();
      await toast(page, 'Archived').getByRole('button', { name: 'Undo' }).click();
      await expect(emailRow(page, HIKE)).toBeVisible();
    });

    test('swiping left past the threshold archives the message too', async ({ demoPage: page }) => {
      await swipeRow(page, emailRow(page, RECEIPTS), -COMMIT_SWIPE_RATIO);
      await expect(emailRow(page, RECEIPTS)).toHaveCount(0);
      await expect(toast(page, 'Archived')).toBeVisible();
    });

    test('the swipe reveal shows the archive icon on the side the row came from', async ({ demoPage: page }) => {
      test.skip(hasSidebar(page), 'phone layout only');
      const row = emailRow(page, HIKE);
      const box = await row.boundingBox();
      const finish = await holdDrag(page, row, (box?.width ?? 0) * SHORT_SWIPE_RATIO);
      const reveal = slidingLayer(row).locator('xpath=preceding-sibling::div[@aria-hidden="true"]');
      await expect(reveal).toBeVisible();
      const [icon, revealBox] = await Promise.all([reveal.locator('svg').boundingBox(), reveal.boundingBox()]);
      expect((icon?.x ?? Number.POSITIVE_INFINITY) + (icon?.width ?? 0) / 2).toBeLessThan((revealBox?.x ?? 0) + (revealBox?.width ?? 0) / 2);
      await finish();
      await expect(reveal).toHaveCount(0);
    });

    test('a mostly vertical drag never archives the message', async ({ demoPage: page }) => {
      const row = emailRow(page, HIKE);
      await dragRow(page, row, 30, 160);
      await expect(row).toBeVisible();
      await expect(toast(page, /Archived|Moved to trash|Snoozed/)).toHaveCount(0);
    });

    test('the Undo toast stays above the compose button', async ({ demoPage: page }) => {
      test.skip(hasSidebar(page), 'the floating compose button is phone-only');
      await swipeRow(page, emailRow(page, HIKE), COMMIT_SWIPE_RATIO);
      const undo = toast(page, 'Archived').getByRole('button', { name: 'Undo' });
      await expect(undo).toBeVisible();
      const compose = page.getByRole('button', { name: 'Compose', exact: true });
      await expect
        .poll(async () => {
          const [undoBox, composeBox] = await Promise.all([undo.boundingBox(), compose.boundingBox()]);
          return undoBox && composeBox ? composeBox.y - (undoBox.y + undoBox.height) : Number.NEGATIVE_INFINITY;
        })
        .toBeGreaterThanOrEqual(0);
    });

    test('in Trash a swipe moves the message back to the inbox', async ({ demoPage: page }) => {
      await goTo(page, 'trash');
      await swipeRow(page, emailRow(page, TRASHED), COMMIT_SWIPE_RATIO);
      await expect(emailRow(page, TRASHED)).toHaveCount(0);
      await expect(toast(page, 'Moved to inbox')).toBeVisible();
    });

    test('in Spam a swipe marks the message as not spam', async ({ demoPage: page }) => {
      await goTo(page, 'spam');
      await swipeRow(page, emailRow(page, SPAM), -COMMIT_SWIPE_RATIO);
      await expect(emailRow(page, SPAM)).toHaveCount(0);
      await expect(toast(page, 'Moved to inbox')).toBeVisible();
    });

    test('drafts do not swipe', async ({ demoPage: page }) => {
      await goTo(page, 'drafts');
      const row = emailRow(page, DRAFT);
      await swipeRow(page, row, COMMIT_SWIPE_RATIO);
      await expect(row).toBeVisible();
      await expect(toast(page, /Discarded|Archived/)).toHaveCount(0);
    });

  });

  test('without pull-to-refresh, the Refresh button reloads the list on touch', async ({ demoPage: page }) => {
    const before = await emailRows(page).count();
    await page.getByRole('button', { name: 'Refresh' }).tap();
    await expect(page.getByRole('button', { name: 'Refresh' })).toBeEnabled();
    await expect(emailRows(page)).toHaveCount(before);
  });

  test('the browser back gesture closes an open thread instead of leaving the app', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Try the demo' }).tap();
    await expect(emailRows(page).first()).toBeVisible({ timeout: 20_000 });
    await emailRow(page, 'Saturday hike?').tap();
    await expect(detailHeading(page, 'Saturday hike?')).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/app/);
    await expect(emailRow(page, 'Saturday hike?')).toBeVisible();
  });

  test('the browser back gesture closes the assistant panel', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Try the demo' }).tap();
    await expect(emailRows(page).first()).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Toggle assistant' }).tap();
    await expect(page.getByRole('complementary', { name: 'Assistant' })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/app/);
    await expect(page.getByRole('complementary', { name: 'Assistant' })).toHaveCount(0);
  });
});

test.describe('compose sheet', () => {
  test('with the keyboard open the Send button stays on screen', async ({ demoPage: page }) => {
    await openComposer(page);
    const viewport = page.viewportSize();
    if (!viewport) throw new Error('no viewport');
    await page.setViewportSize({ width: viewport.width, height: Math.round(viewport.height * 0.55) });
    await composer(page).getByPlaceholder('Write your message').tap();
    const send = await composer(page).getByRole('button', { name: 'Send', exact: true }).boundingBox();
    const resized = page.viewportSize();
    expect(send && resized ? send.y + send.height : Number.POSITIVE_INFINITY).toBeLessThanOrEqual(resized?.height ?? 0);
    expect(send?.y ?? -1).toBeGreaterThanOrEqual(0);
  });

  test('the sheet fills the width and the To field is reachable', async ({ demoPage: page }) => {
    test.skip(hasSidebar(page), 'the full-width sheet is phone-only');
    await openComposer(page);
    const box = await composer(page).boundingBox();
    expect(Math.round(box?.width ?? 0)).toBeGreaterThanOrEqual((page.viewportSize()?.width ?? 0) - 2);
    await fillComposer(page, { to: 'leo.park@postbox.example' });
    await expect(composer(page).getByPlaceholder('To')).toHaveValue('leo.park@postbox.example');
  });

  test('the sheet sits above the navigation drawer layer', async ({ demoPage: page }) => {
    await openComposer(page);
    const z = await composer(page).evaluate((element) => Number(getComputedStyle(element).zIndex));
    const drawerZ = await sidebar(page).evaluate((element) => Number(getComputedStyle(element).zIndex) || 0);
    expect(z).toBeGreaterThan(drawerZ);
  });
});

test.describe('installable app', () => {
  test('the manifest is linked and describes an installable standalone app', async ({ demoPage: page, request }) => {
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href).toBeTruthy();
    const response = await request.get(href ?? '/manifest.webmanifest');
    expect(response.ok()).toBe(true);
    const manifest = (await response.json()) as {
      name: string;
      short_name: string;
      display: string;
      start_url: string;
      theme_color: string;
      background_color: string;
      icons: { sizes: string; purpose?: string }[];
      shortcuts: { name: string; url: string }[];
    };
    expect(manifest.name).toBe('MailFlowAI');
    expect(manifest.short_name).toBe('MailFlow');
    expect(manifest.theme_color).toBe(CANVAS_COLOR.dark);
    expect(manifest.background_color).toBe(CANVAS_COLOR.dark);
    expect(manifest.shortcuts.map(({ name, url }) => ({ name, url }))).toEqual([
      { name: 'Compose', url: '/app?action=compose' },
      { name: 'Search mail', url: '/app?action=search' },
    ]);
    for (const size of ['192x192', '512x512']) {
      for (const purpose of ['any', 'maskable']) {
        expect(manifest.icons.some((icon) => icon.sizes === size && icon.purpose === purpose)).toBe(true);
      }
    }
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/app');
    expect(manifest.icons.map((icon) => icon.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
    expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
    for (const icon of ['/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png']) {
      expect((await request.get(icon)).ok()).toBe(true);
    }
  });

  test('the Compose shortcut opens the composer and clears the launch parameter', async ({ page }) => {
    await openDemo(page, `${DEMO_URL}&action=compose`);
    await expect(composer(page)).toBeVisible();
    await expect(page).not.toHaveURL(/action=/);
  });

  test('the Search shortcut focuses the search box and clears the launch parameter', async ({ page }) => {
    await openDemo(page, `${DEMO_URL}&action=search`);
    await expect(page.getByRole('textbox', { name: 'Search mail' })).toBeFocused();
    await expect(page).not.toHaveURL(/action=/);
  });

  test.describe('service worker', () => {
    test.use({ serviceWorkers: 'allow' });

    test('registers /sw.js and takes control of the page', async ({ demoPage: page }) => {
      const script = await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.scriptURL ?? '');
      expect(new URL(script).pathname).toBe('/sw.js');
      await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 20_000 }).toBe(true);
    });

    test('the installed start URL works offline', async ({ demoPage: page, context }) => {
      await page.evaluate(async () => navigator.serviceWorker.ready);
      await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 20_000 }).toBe(true);
      await context.setOffline(true);
      await page.goto('/');
      await expect(page.getByRole('link', { name: 'Try the demo' })).toBeVisible();
    });
  });
});
