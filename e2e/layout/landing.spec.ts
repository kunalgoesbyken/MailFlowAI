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

const REPO_DOCS_PATH = '/kunalgoesbyken/MailFlowAI/tree/main/docs';

test('the nav and the footer both link to the repository docs', async ({ page }) => {
  await page.setViewportSize(CORE_SIZES.laptop);
  await openLanding(page);
  for (const region of [page.getByRole('navigation', { name: 'Primary' }), page.getByRole('contentinfo')]) {
    const href = await region.getByRole('link', { name: 'Docs', exact: true }).getAttribute('href');
    expect(new URL(href ?? '').pathname, 'docs link path').toBe(REPO_DOCS_PATH);
  }
});

test('the licence is mentioned once and only in the footer', async ({ page }) => {
  await page.setViewportSize(CORE_SIZES.laptop);
  await openLanding(page);
  const mentions = await page.locator('main, header, footer').evaluateAll((regions) =>
    regions.filter((region) => /\bMIT\b/.test(region.textContent ?? '')).map((region) => region.tagName.toLowerCase()),
  );
  expect(mentions, 'regions that mention MIT').toEqual(['footer']);
});

test('product images are real 2x captures that scale down with their window and are never enlarged', async ({ page }) => {
  await page.setViewportSize(CORE_SIZES.laptop);
  await openLanding(page);
  const sizes = await page.locator('.demo__layer img').evaluateAll(async (imgs) => {
    const images = imgs as HTMLImageElement[];
    for (const img of images) {
      img.scrollIntoView({ block: 'center', behavior: 'instant' });
      await Promise.race([img.decode().catch(() => undefined), new Promise((resolve) => setTimeout(resolve, 5000))]);
    }
    return images
      .filter((img) => img.offsetWidth > 0)
      .map((img) => ({ src: img.currentSrc, shown: [img.offsetWidth, img.offsetHeight], natural: [img.naturalWidth, img.naturalHeight], attributes: [Number(img.getAttribute('width')), Number(img.getAttribute('height'))] }));
  });
  expect(sizes.length, 'visible product images').toBeGreaterThan(0);
  for (const size of sizes) {
    expect(size.natural, `${size.src} is a 2x capture`).toEqual(size.attributes.map((value) => value * 2));
    expect(size.shown[0], `${size.src} is never enlarged`).toBeLessThanOrEqual(size.attributes[0]);
    expect(Math.abs(size.shown[1] * size.attributes[0] - size.shown[0] * size.attributes[1]), `${size.src} keeps its aspect ratio`).toBeLessThanOrEqual(size.attributes[0]);
  }
});

test('every product image has a dark variant chosen by the colour scheme', async ({ page }) => {
  await page.setViewportSize(CORE_SIZES.laptop);
  await openLanding(page);
  const withoutDark = await page.locator('.demo__layer picture').evaluateAll((pictures) =>
    pictures.filter((picture) => !picture.querySelector('source[media="(prefers-color-scheme: dark)"]')).map((picture) => picture.innerHTML),
  );
  expect(withoutDark, 'pictures without a dark source').toEqual([]);
});

test('the hero demo plays in view, pauses off screen and shows a finished still for reduced motion', async ({ page }) => {
  await page.setViewportSize(CORE_SIZES.laptop);
  await openLanding(page);
  const states = () => page.evaluate(() => document.getAnimations().filter((animation) => (animation.effect as KeyframeEffect | null)?.target?.closest('.demo[data-demo="triage"]')).map((animation) => animation.playState));
  await expect.poll(async () => (await states()).filter((state) => state === 'running').length, 'hero layers animate').toBeGreaterThan(0);
  await page.evaluate(() => scrollTo({ top: 5000, behavior: 'instant' }));
  await expect.poll(async () => (await states()).filter((state) => state === 'running').length, 'hero layers pause off screen').toBe(0);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await settle(page);
  expect(await states(), 'no demo animation under reduced motion').toEqual([]);
  const sorted = page.locator('.demo[data-demo="triage"] [data-layer="2"]');
  await expect(sorted).toHaveCSS('opacity', '1');
  await expect(sorted).toHaveCSS('clip-path', /^(none|inset\(0(%|px)?( 0(%|px)?){0,3}\))$/);
});

test('the copy button is a 44px icon button that announces Copied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.setViewportSize(CORE_SIZES.mobile);
  await openLanding(page);
  const copy = page.getByRole('button', { name: /^Copy Run it$/ });
  await copy.scrollIntoViewIfNeeded();
  const box = await rectOf(copy);
  expect(box.width, 'copy button width').toBeGreaterThanOrEqual(TOUCH_TARGET_PX);
  expect(box.height, 'copy button height').toBeGreaterThanOrEqual(TOUCH_TARGET_PX);
  await copy.click();
  await expect(page.getByRole('status').filter({ hasText: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText()), 'clipboard text').toBe('npm run dev');
});

test('things that cannot be clicked do not look clickable', async ({ page }) => {
  await page.setViewportSize(CORE_SIZES.laptop);
  await openLanding(page);
  const cursors = await page.locator('.demo, .demo img, .keys kbd, .labels li, .more__row, .facts__item').evaluateAll((nodes) => [...new Set(nodes.map((node) => getComputedStyle(node).cursor))]);
  expect(cursors, 'cursors on static content').toEqual(['auto']);
});

test('the keyboard band shares its top and bottom edges between the text and the demo', async ({ page }) => {
  await page.setViewportSize(CORE_SIZES.laptop);
  await openLanding(page);
  const heading = await rectOf(page.locator('#speed-title'));
  const keys = await rectOf(page.getByRole('list', { name: 'Single-key shortcuts' }));
  const demo = await rectOf(page.locator('.speed__demo'));
  expect(Math.abs(heading.y - demo.y), 'heading top against demo top').toBeLessThanOrEqual(12);
  expect(Math.abs(keys.bottom - demo.bottom), 'keys bottom against demo bottom').toBeLessThanOrEqual(2);
});

test('pulling past the end of the page lifts the footer and springs back', async ({ page }) => {
  await page.setViewportSize(CORE_SIZES.laptop);
  await openLanding(page);
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  const lifted = await page.evaluate(async () => {
    window.dispatchEvent(new WheelEvent('wheel', { deltaY: 300 }));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return { active: document.querySelector<HTMLElement>('.flip')?.dataset.active, transform: document.querySelector<HTMLElement>('.lift')?.style.transform };
  });
  expect(lifted.active, 'reveal panel shown').toBe('true');
  expect(lifted.transform, 'footer lifted').toContain('translate3d');
  await expect(page.locator('.flip')).toHaveAttribute('data-active', 'false');
  expect(await page.locator('.lift').evaluate((node) => (node as HTMLElement).style.transform), 'footer settled').toBe('');
});
