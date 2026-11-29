import { expect, test, type Page } from '@playwright/test';
import {
  BASE_USE,
  CORE_SIZES,
  emailRows,
  expectCleanLayout,
  mainRegion,
  openLiveMailbox,
  probe,
  rectOf,
  sender,
  settle,
  sidebar,
  threadHeading,
  type MockLabel,
  type MockMailbox,
  type MockMessage,
} from './helpers';

test.use(BASE_USE);

const ACCOUNT = 'layout.tester@layout.example';
const NO_SPACE_SUBJECT = 'Q'.repeat(400);
const LONG_NAME = 'Bartholomew-Alexandria Fitzwilliam-Montgomery '.repeat(5).slice(0, 200);
const LONG_URL = `https://tracking.layout.example/${'a1b2c3d4'.repeat(80)}`;
const LONG_ADDRESS = `${'very.long.local.part'.repeat(12)}@${'subdomain'.repeat(10)}.example`;
const RTL_SUBJECT = 'تحديث المشروع الأسبوعي: الموعد النهائي يوم الخميس';
const RTL_BODY = '<div dir="rtl"><p>مرحبا، هذا تحديث المشروع الأسبوعي. يرجى مراجعة المرفقات قبل الاجتماع.</p><p>שלום, זהו עדכון שבועי.</p></div>';
const CJK_SUBJECT = '会议纪要和下周的工作安排請確認添付ファイルの内容について至急ご確認ください'.repeat(3);
const ZWJ_SUBJECT = 'Family 👩‍👩‍👧‍👦 pride 🏳️‍🌈 dev 🧑🏽‍💻 flags 🇮🇳🇯🇵 ok 👍🏾';
const WORDS = ['budget', 'review', 'timeline', 'deliverable', 'quarterly', 'stakeholder', 'roadmap', 'migration'];
const LONG_BODY = Array.from({ length: 5000 }, (_, i) => WORDS[i % WORDS.length]).join(' ');
const WIDE_IMAGE = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="300"><rect width="4000" height="300" fill="#3b82f6"/></svg>')}`;
const QUOTE_DEPTH = 60;
const NESTED_QUOTES = `<p>Top level reply</p>${'<blockquote>'.repeat(QUOTE_DEPTH)}<p>deepest quoted line of the conversation</p>${'</blockquote>'.repeat(QUOTE_DEPTH)}`;
const WIDE_TABLE = `<table style="width:3000px"><tr>${Array.from({ length: 30 }, (_, i) => `<td style="white-space:nowrap">Column ${i} quarterly figure</td>`).join('')}</tr></table>`;
const WIDE_PRE = `<pre>${'const value = computeSomethingVeryLong();'.repeat(60)}</pre>`;
const WIDE_HTML = `<p>Report attached.</p>${WIDE_TABLE}${WIDE_PRE}<p><img src="${WIDE_IMAGE}" width="4000" height="300" alt="chart"></p><p>${LONG_URL}</p>`;
const LABEL_COUNT = 500;
const ATTACHMENT_COUNT = 100;

const LABELS: MockLabel[] = Array.from({ length: LABEL_COUNT }, (_, i) => ({
  id: `Label_${i}`,
  name: `Clients/Region-${i % 12}/Project ${i} with a fairly long descriptive label name`,
  type: 'user',
}));

const STRESS: Record<string, MockMessage> = {
  noSpace: { id: 'no-space', from: sender(LONG_NAME, 'long.name@layout.example'), subject: NO_SPACE_SUBJECT, body: `See ${LONG_URL}`, labels: ['INBOX', 'UNREAD', ...LABELS.slice(0, 50).map((l) => l.id)] },
  unbroken: { id: 'unbroken', from: sender('Ops', 'ops@layout.example'), subject: 'Unbroken link and address', body: `Open ${LONG_URL} or write to ${LONG_ADDRESS} today.` },
  wide: { id: 'wide', from: sender('Finance', 'finance@layout.example'), subject: 'Wide table, pre block and a 4000px image', body: WIDE_HTML, html: true },
  quotes: { id: 'quotes', from: sender('Thread', 'thread@layout.example'), subject: 'Deeply nested quotes', body: NESTED_QUOTES, html: true },
  rtl: { id: 'rtl', from: sender('ليلى حداد', 'layla@layout.example'), subject: RTL_SUBJECT, body: RTL_BODY, html: true },
  cjk: { id: 'cjk', from: sender('山田太郎', 'yamada@layout.example'), subject: CJK_SUBJECT, body: CJK_SUBJECT.repeat(10) },
  zwj: { id: 'zwj', from: sender('Emoji 👩‍💻 Person', 'emoji@layout.example'), subject: ZWJ_SUBJECT, body: ZWJ_SUBJECT.repeat(20) },
  long: { id: 'long', from: sender('Writer', 'writer@layout.example'), subject: 'A 5000-word body', body: LONG_BODY },
  attachments: {
    id: 'attachments',
    from: sender('Archive', 'archive@layout.example'),
    subject: '100 attachments',
    body: 'All files attached.',
    attachments: Array.from({ length: ATTACHMENT_COUNT }, (_, i) => ({
      filename: `quarterly-report-final-v${i}-reviewed-by-legal-and-finance-${'x'.repeat(40)}.pdf`,
      mimeType: 'application/pdf',
      size: 120_000 + i,
    })),
  },
};

const stressMailbox = (): MockMailbox => ({
  account: ACCOUNT,
  labels: LABELS,
  messages: Object.values(STRESS).map((message, i) => ({ ...message, minutesAgo: i * 30 })),
});

const rowFor = (page: Page, subjectStart: string) => emailRows(page).filter({ hasText: subjectStart.slice(0, 30) }).first();

async function openStress(page: Page, key: keyof typeof STRESS): Promise<void> {
  await rowFor(page, STRESS[key].subject).click();
  await expect(threadHeading(page)).toBeVisible();
  await settle(page);
}

const messageFrame = (page: Page) => mainRegion(page).locator('iframe').first();

for (const [name, size] of [['mobile', CORE_SIZES.mobile], ['laptop', CORE_SIZES.laptop]] as const) {
  test.describe(`${name} content stress`, () => {
    test.beforeEach(async ({ page }) => {
      await openLiveMailbox(page, stressMailbox(), { size });
    });

    test('every stress row has the same height and the list stays clean', async ({ page }) => {
      const heights = await emailRows(page).evaluateAll((rows) => rows.map((row) => Math.round(row.getBoundingClientRect().height)));
      expect(heights.length, 'all stress messages listed').toBe(Object.keys(STRESS).length);
      expect(Math.max(...heights) - Math.min(...heights), `row heights ${heights.join(', ')}`).toBeLessThanOrEqual(1);
      await expectCleanLayout(page, `${name} stress list`);
    });

    test('a 400-character subject with no spaces wraps inside the thread header', async ({ page }) => {
      await openStress(page, 'noSpace');
      const heading = await rectOf(threadHeading(page));
      const main = await rectOf(mainRegion(page));
      const overflow = await threadHeading(page).evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(heading.right, 'subject stays inside the main column').toBeLessThanOrEqual(main.right + 1);
      expect(overflow, 'subject heading overflows its own box by').toBeLessThanOrEqual(0);
      await expect(threadHeading(page)).toHaveText(NO_SPACE_SUBJECT);
      await expectCleanLayout(page, `${name} no-space subject`);
    });

    test('a 200-character sender name and 50 label chips do not push the layout', async ({ page }) => {
      await openStress(page, 'noSpace');
      const header = mainRegion(page).locator('header').filter({ has: page.getByRole('heading', { level: 1 }) });
      const box = await rectOf(header);
      expect(box.right, 'thread header right edge').toBeLessThanOrEqual((await rectOf(mainRegion(page))).right + 1);
      expect(box.height, 'thread header height leaves room for the message').toBeLessThanOrEqual(size.height * 0.5);
      await expectCleanLayout(page, `${name} long sender and chips`);
    });

    test('unbroken URLs and addresses wrap inside a plain-text body', async ({ page }) => {
      await openStress(page, 'unbroken');
      const body = mainRegion(page).locator('article').getByText(LONG_URL.slice(0, 40));
      const box = await rectOf(body);
      expect(box.right, 'body text right edge').toBeLessThanOrEqual((await rectOf(mainRegion(page))).right + 1);
      await expectCleanLayout(page, `${name} unbroken body`);
    });

    test('wide tables, pre blocks and a 4000px image scroll inside the message, not the page', async ({ page }) => {
      await openStress(page, 'wide');
      const frame = messageFrame(page);
      const frameBox = await rectOf(frame);
      const main = await rectOf(mainRegion(page));
      expect(frameBox.right, 'message frame right edge').toBeLessThanOrEqual(main.right + 1);
      const inner = await frame.contentFrame().locator('body').evaluate((body) => {
        const img = body.querySelector('img');
        const pre = body.querySelector('pre');
        const style = getComputedStyle(body);
        return {
          scrollWidth: body.scrollWidth,
          clientWidth: body.clientWidth,
          overflowX: style.overflowX,
          imageWidth: img ? img.getBoundingClientRect().width : -1,
          preOverflow: pre ? pre.scrollWidth - pre.clientWidth : -1,
        };
      });
      expect(inner.imageWidth, 'image is scaled to the frame').toBeLessThanOrEqual(inner.clientWidth + 1);
      expect(inner.imageWidth, 'image still renders').toBeGreaterThan(0);
      expect(inner.preOverflow, 'pre block wraps').toBeLessThanOrEqual(0);
      expect(['auto', 'scroll'], 'the wide table scrolls inside the message').toContain(inner.overflowX);
      expect(inner.scrollWidth, 'the wide table is wider than the frame').toBeGreaterThan(inner.clientWidth);
      await expectCleanLayout(page, `${name} wide html`);
    });

    test('60 levels of quoting keep the deepest line readable', async ({ page }) => {
      await openStress(page, 'quotes');
      const toggle = mainRegion(page).getByRole('button', { name: 'Show trimmed content' });
      if (await toggle.isVisible()) await toggle.click();
      const deepest = messageFrame(page).contentFrame().getByText('deepest quoted line of the conversation');
      await expect(deepest).toBeVisible();
      const width = await deepest.evaluate((el) => el.getBoundingClientRect().width);
      expect(width, 'width left for the deepest quoted line').toBeGreaterThanOrEqual(120);
      await expectCleanLayout(page, `${name} nested quotes`);
    });

    test('right-to-left subjects and bodies render right to left', async ({ page }) => {
      await openStress(page, 'rtl');
      await expect(threadHeading(page)).toHaveText(RTL_SUBJECT);
      expect(await threadHeading(page).evaluate((el) => getComputedStyle(el).direction), 'subject heading direction').toBe('rtl');
      const rowSubject = rowFor(page, RTL_SUBJECT);
      await page.getByRole('button', { name: 'Back' }).click();
      expect(await rowSubject.getByText(RTL_SUBJECT).evaluate((el) => getComputedStyle(el).direction), 'list subject direction').toBe('rtl');
      await openStress(page, 'rtl');
      const bodyDirection = await messageFrame(page).contentFrame().locator('div[dir="rtl"]').evaluate((el) => getComputedStyle(el).direction);
      expect(bodyDirection, 'html body keeps its dir attribute').toBe('rtl');
      await expectCleanLayout(page, `${name} rtl`);
    });

    test('CJK and emoji ZWJ sequences survive decoding and wrap cleanly', async ({ page }) => {
      await openStress(page, 'zwj');
      await expect(threadHeading(page)).toHaveText(ZWJ_SUBJECT);
      await expectCleanLayout(page, `${name} zwj`);
      await page.getByRole('button', { name: 'Back' }).click();
      await openStress(page, 'cjk');
      await expect(threadHeading(page)).toHaveText(CJK_SUBJECT);
      const heading = await rectOf(threadHeading(page));
      expect(heading.right, 'CJK subject stays inside the main column').toBeLessThanOrEqual((await rectOf(mainRegion(page))).right + 1);
      await expectCleanLayout(page, `${name} cjk`);
    });

    test('a 5000-word body scrolls inside the thread and keeps the reply bar on screen', async ({ page }) => {
      await openStress(page, 'long');
      const reply = mainRegion(page).locator('footer').getByRole('button', { name: 'Reply', exact: true });
      const box = await rectOf(reply);
      expect(box.bottom, 'reply button bottom edge').toBeLessThanOrEqual(size.height);
      expect(box.y, 'reply button top edge').toBeGreaterThanOrEqual(0);
      const pageScroll = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      expect(pageScroll, 'the page itself does not scroll').toBeLessThanOrEqual(0);
      await expectCleanLayout(page, `${name} long body`);
    });

    test('100 attachments with long names stay inside the thread', async ({ page }) => {
      await openStress(page, 'attachments');
      const reply = mainRegion(page).locator('footer').getByRole('button', { name: 'Reply', exact: true });
      expect((await rectOf(reply)).bottom, 'reply bar stays on screen').toBeLessThanOrEqual(size.height);
      await expectCleanLayout(page, `${name} attachments`);
    });
  });
}

test('500 labels scroll inside the sidebar and keep the command and account controls on screen', async ({ page }) => {
  await openLiveMailbox(page, stressMailbox(), { size: CORE_SIZES.laptop });
  const labels = sidebar(page).getByRole('region', { name: 'Labels' });
  await expect(labels.getByRole('button', { name: LABELS[0].name, exact: true })).toBeVisible();
  const box = await rectOf(sidebar(page));
  expect(box.height, 'sidebar height').toBeLessThanOrEqual(CORE_SIZES.laptop.height);
  const commands = await rectOf(sidebar(page).getByRole('button', { name: /^Commands/ }));
  expect(commands.bottom, 'commands button stays on screen').toBeLessThanOrEqual(CORE_SIZES.laptop.height);
  const account = await rectOf(page.getByRole('button', { name: new RegExp(`^Account: ${ACCOUNT}`) }));
  expect(account.bottom, 'account switcher stays on screen').toBeLessThanOrEqual(CORE_SIZES.laptop.height);
  const labelList = await labels.locator('ul').evaluate((ul) => ({ scroll: ul.scrollHeight, client: ul.clientHeight, overflowY: getComputedStyle(ul).overflowY }));
  expect(labelList.scroll, 'label list is taller than its box').toBeGreaterThan(labelList.client);
  expect(['auto', 'scroll'], 'label list scrolls').toContain(labelList.overflowY);
  await expectCleanLayout(page, '500 labels');
});

test('a 10k-message mailbox keeps the rendered list bounded after 300 rows are loaded', async ({ page }) => {
  test.setTimeout(240_000);
  const messages: MockMessage[] = Array.from({ length: 10_000 }, (_, i) => ({
    id: `bulk-${i}`,
    from: sender(`Bulk sender ${i}`, `bulk${i}@layout.example`),
    subject: `Bulk message ${i}`,
    body: `Body of bulk message ${i}`,
    minutesAgo: i,
  }));
  await openLiveMailbox(page, { account: ACCOUNT, messages }, { size: CORE_SIZES.laptop });
  const loadMore = mainRegion(page).getByRole('button', { name: /^Load more/ });
  const loadedCount = async (): Promise<number> => Number(((await loadMore.textContent()) ?? '').replace(/\D/g, ''));
  while ((await loadedCount()) < 300) {
    const before = await loadedCount();
    await loadMore.click();
    await expect.poll(loadedCount).toBeGreaterThan(before);
  }
  await expect(loadMore).toBeVisible();
  const rendered = await emailRows(page).count();
  const nodes = await probe.domNodes(page);
  expect(rendered, 'rows in the DOM after loading 300 of 10,000 (virtualized lists keep this near the visible count)').toBeLessThanOrEqual(100);
  expect(nodes, 'total DOM nodes').toBeLessThanOrEqual(5000);
  await expectCleanLayout(page, '10k mailbox');
});
