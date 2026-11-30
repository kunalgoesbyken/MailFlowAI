import { expect, hasSidebar, test } from '../fixtures';

const DOC_PATHS = ['/docs', '/docs/features', '/docs/how-it-works', '/docs/self-hosting', '/docs/privacy-and-data', '/docs/shortcuts'];
const GITHUB_DOCS = /github\.com\/[^/]+\/[^/]+\/(blob|tree)\/[^/]+\/docs(\/|$)/;
const CRLF = '\r\n';
const COPY_BUTTON = /^Copy .+ code$/;

test('the landing nav Docs link opens the docs on this site', async ({ page }) => {
  test.skip(!hasSidebar(page), 'the nav text links are hidden on phones');
  await page.goto('/');
  const link = page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Docs', exact: true });
  await expect(link).toHaveAttribute('href', '/docs');
  await link.click();
  await expect(page).toHaveURL(/\/docs$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Docs' })).toBeVisible();
});

test('the footer Docs and Self-hosting links stay on this site', async ({ page }) => {
  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  await expect(footer.getByRole('link', { name: 'Docs', exact: true })).toHaveAttribute('href', '/docs');
  await expect(footer.getByRole('link', { name: 'Self-hosting', exact: true })).toHaveAttribute('href', '/docs/self-hosting');
});

for (const path of DOC_PATHS) {
  test.describe(path, () => {
    test.beforeEach(({ page }) => page.goto(path));

    test('has one h1, the landmarks and the current page marked', async ({ page }) => {
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(page.getByRole('main')).toHaveCount(1);
      await expect(page.getByRole('navigation', { name: 'Docs pages' }).locator('[aria-current="page"]')).toHaveAttribute('href', path);
      await expect(page.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main');
    });

    test('links nowhere into the GitHub docs and every in-page link lands on a heading', async ({ page }) => {
      const hrefs = await page.locator('a[href]').evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute('href') ?? ''));
      expect(hrefs.filter((href) => GITHUB_DOCS.test(href)), 'links into the GitHub docs').toEqual([]);
      const docLinks = hrefs.filter((href) => href.startsWith('/docs')).map((href) => href.split('#')[0]);
      expect(docLinks.filter((href) => !DOC_PATHS.includes(href)), 'docs links to pages that do not exist').toEqual([]);
      const missing = await page.evaluate(() =>
        [...document.querySelectorAll('a[href^="#"]')].map((anchor) => anchor.getAttribute('href') ?? '').filter((href) => href.length > 1 && !document.getElementById(href.slice(1))),
      );
      expect(missing, 'in-page links with no target').toEqual([]);
    });

    test('heading ids are unique', async ({ page }) => {
      const ids = await page.locator('main [id]').evaluateAll((nodes) => nodes.map((node) => node.id));
      expect(ids.length, 'ids on the page').toBeGreaterThan(0);
      expect(new Set(ids).size, 'unique ids').toBe(ids.length);
    });
  });
}

test('the self-hosting page keeps its tables and code blocks', async ({ page }) => {
  await page.goto('/docs/self-hosting');
  await expect(page.getByRole('region', { name: 'Table' }).first()).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: '5. Run it' })).toBeVisible();
  await expect(page.getByRole('button', { name: COPY_BUTTON }).first()).toBeVisible();
});

test('the shortcuts page lists the keys the app handles', async ({ page }) => {
  await page.goto('/docs/shortcuts');
  const row = page.locator('.docs__keys > div').filter({ hasText: 'Compose a new message' });
  await expect(row.locator('kbd')).toHaveText(['c']);
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveCount(5);
});

test('the copy button on a code block copies exactly that code', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/docs/self-hosting');
  const block = page.locator('.code').filter({ has: page.getByRole('button', { name: COPY_BUTTON }) }).first();
  const code = await block.locator('pre').innerText();
  await block.getByRole('button', { name: COPY_BUTTON }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Copied' })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.replaceAll(CRLF, '\n')).toBe(code);
});
