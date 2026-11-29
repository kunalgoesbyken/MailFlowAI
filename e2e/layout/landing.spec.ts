import { expect, test, type Page } from '@playwright/test';
import {
  BASE_USE,
  CORE_SIZES,
  THEMES,
  TOUCH_TARGET_PX,
  WIDTH_SWEEP,
  expectCleanLayout,
  installProbe,
  probe,
  rectOf,
  settle,
  sweepSize,
} from './helpers';

test.use(BASE_USE);

async function openLanding(page: Page): Promise<void> {
  await installProbe(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await settle(page);
}

for (const width of WIDTH_SWEEP) {
  test(`landing lays out cleanly at ${width}px`, async ({ page }) => {
    await page.setViewportSize(sweepSize(width));
    await openLanding(page);
    await expectCleanLayout(page, `landing ${width}px`);
  });
}

for (const theme of THEMES) {
  test(`landing text meets AA in ${theme}`, async ({ page }) => {
    await page.setViewportSize(CORE_SIZES.laptop);
    await page.emulateMedia({ colorScheme: theme });
    await openLanding(page);
    expect((await probe.textContrast(page)).map((f) => `${f.desc}: ${f.ratio}:1`), `${theme} landing contrast`).toEqual([]);
  });
}

test('hero headline and the demo link are above the fold at 1280x800', async ({ page }) => {
  await page.setViewportSize(CORE_SIZES.laptop);
  await openLanding(page);
  const heading = await rectOf(page.getByRole('heading', { level: 1 }));
  expect(heading.y, 'headline top').toBeGreaterThanOrEqual(0);
  expect(heading.bottom, 'headline bottom').toBeLessThanOrEqual(CORE_SIZES.laptop.height);
  const demo = page.getByRole('link', { name: /try the demo/i }).first();
  await expect(demo).toBeVisible();
  const link = await rectOf(demo);
  expect(link.bottom, 'demo link bottom').toBeLessThanOrEqual(CORE_SIZES.laptop.height);
  const href = new URL((await demo.getAttribute('href')) ?? '', page.url());
  expect(href.pathname, 'demo link path').toBe('/app');
  expect(href.searchParams.get('demo'), 'demo link query').toBe('1');
  expect(await page.evaluate(() => scrollY), 'no scrolling needed').toBe(0);
});

test('the demo link opens the demo inbox', async ({ page }) => {
  await page.setViewportSize(CORE_SIZES.laptop);
  await page.route('**/api/ai/**', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"off"}' }));
  await page.route('**/api/chat', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"off"}' }));
  await openLanding(page);
  await page.getByRole('link', { name: /try the demo/i }).first().click();
  await expect(page).toHaveURL(/\/app\?demo=1/);
  await expect(page.getByRole('status').filter({ hasText: /demo/i }).first()).toBeVisible();
});

test('exactly one h1 and every image has alt text', async ({ page }) => {
  await page.setViewportSize(CORE_SIZES.laptop);
  await openLanding(page);
  await expect(page.locator('h1')).toHaveCount(1);
  const missingAlt = await page.locator('img:not([alt])').evaluateAll((imgs) => imgs.map((img) => (img as HTMLImageElement).src));
  expect(missingAlt, 'images without alt').toEqual([]);
});

test('every link resolves and none is a placeholder', async ({ page, request }) => {
  await page.setViewportSize(CORE_SIZES.laptop);
  await openLanding(page);
  const hrefs: string[] = await page.locator('a').evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
  expect(hrefs.length, 'landing has links').toBeGreaterThan(0);
  const placeholders = hrefs.filter((href) => !href.trim() || href === '#' || href.startsWith('javascript:'));
  expect(placeholders, 'placeholder links').toEqual([]);
  for (const href of new Set(hrefs)) {
    const url = new URL(href, page.url());
    if (url.hash && url.pathname === new URL(page.url()).pathname) {
      await expect.soft(page.locator(`[id="${decodeURIComponent(url.hash.slice(1))}"]`), `anchor ${href} has a target`).toHaveCount(1);
      continue;
    }
    if (url.origin !== new URL(page.url()).origin) {
      expect.soft(['https:', 'mailto:'], `external link ${href} uses https or mailto`).toContain(url.protocol);
      continue;
    }
    const response = await request.get(url.toString());
    expect.soft(response.status(), `${href} responds`).toBeLessThan(400);
  }
});

test('landing tap targets are at least 44px on a phone', async ({ page }) => {
  await page.setViewportSize(CORE_SIZES.mobile);
  await openLanding(page);
  expect(await probe.tapTargets(page, TOUCH_TARGET_PX), 'undersized landing targets').toEqual([]);
});
