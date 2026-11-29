import type { Page } from '@playwright/test';
import {
  FIXED_NOW,
  SEND_SETTLE_TIMEOUT,
  UNDO_WINDOW_MS,
  closeComposer,
  composer,
  demoProfileUrl,
  emailRow,
  emailRows,
  expect,
  fillComposer,
  goTo,
  mockAi,
  openComposer,
  openDemo,
  openEmail,
  openPalette,
  palette,
  paletteInput,
  paletteOption,
  sendComposer,
  sidebar,
  test,
  toast,
  unreadBadge,
} from '../fixtures';
import { hasSidebar, openNavDrawer } from '../layout/helpers';
import { searchTranslation } from '../search-filters';

const RECIPIENT = 'hannah@kestrelfinch.example';
const REVIEW = 'Can you review PR #214 before Thursday?';
const HIKE = 'Saturday hike?';
const RECEIPTS = 'Two receipts missing for October';
const TALK = 'Talk slot at Frontend Folks in December?';
const TRASHED = 'Last chance: free shipping ends tonight';
const TRASHED_TWO = 'Your Notedeck trial ends in 3 days';
const SPAM = 'Page one on Google in 7 days, guaranteed';
const DRAFT_GARETH = 'Joinery site: two follow-up questions';
const DRAFT_STANDUP = 'Notes for Thursday standup';

const main = (page: Page) => page.locator('#main-content');
const toolbar = (page: Page) => page.getByRole('toolbar', { name: 'Selected messages' });
const select = (page: Page, subject: string) => page.getByRole('checkbox', { name: `Select ${subject}` });
const checkboxes = (page: Page) => page.getByRole('checkbox', { name: /^Select (?!all)/ });
const undo = (page: Page, text: string | RegExp) => toast(page, text).getByRole('button', { name: 'Undo' });
const refresh = (page: Page) => page.getByRole('button', { name: 'Refresh' }).click();
const bulk = (page: Page, name: string) => toolbar(page).getByRole('button', { name, exact: true });
const searchBox = (page: Page) => page.getByPlaceholder('Search mail ( / )');
const aiSearchBox = (page: Page) => page.getByRole('textbox', { name: 'Describe the mail you want to find' });
const draftToast = (page: Page) => toast(page, 'Draft saved');

const openClockedDemo = async (page: Page): Promise<void> => {
  await page.clock.install({ time: FIXED_NOW });
  await openDemo(page);
};

const bulkArchive = async (page: Page, subject: string): Promise<void> => {
  await select(page, subject).check();
  await bulk(page, 'Archive').click();
};

test.describe('undo on every mail action', () => {
  test('archive from the list can be undone and the message comes back exactly as it was', async ({ demoPage: page }) => {
    const before = await unreadBadge(page);
    await bulkArchive(page, REVIEW);
    await expect(emailRow(page, REVIEW)).toHaveCount(0);
    await undo(page, 'Archived 1 message').click();
    await expect(emailRow(page, REVIEW)).toBeVisible();
    await expect(emailRow(page, REVIEW).getByRole('button', { name: /^Unstar / })).toBeVisible();
    await expect.poll(() => unreadBadge(page)).toBe(before);
    await refresh(page);
    await expect(emailRow(page, REVIEW)).toBeVisible();
  });

  test('archive from the open message can be undone', async ({ demoPage: page }) => {
    await openEmail(page, HIKE);
    await main(page).getByRole('button', { name: 'Archive', exact: true }).click();
    await expect(emailRow(page, HIKE)).toHaveCount(0);
    await undo(page, 'Archived').click();
    await expect(emailRow(page, HIKE)).toBeVisible();
    await refresh(page);
    await expect(emailRow(page, HIKE)).toBeVisible();
  });

  test('move to trash can be undone, and the message never reaches Trash for good', async ({ demoPage: page }) => {
    await select(page, HIKE).check();
    await bulk(page, 'Move to trash').click();
    await expect(emailRow(page, HIKE)).toHaveCount(0);
    await undo(page, 'Moved 1 message to trash').click();
    await expect(emailRow(page, HIKE)).toBeVisible();
    await refresh(page);
    await expect(emailRow(page, HIKE)).toBeVisible();
    await goTo(page, 'trash');
    await expect(emailRow(page, HIKE)).toHaveCount(0);
  });

  test('a star and its undo flip the star back', async ({ demoPage: page }) => {
    const row = emailRow(page, HIKE);
    await row.getByRole('button', { name: /^Star / }).click();
    await undo(page, 'Starred').click();
    await expect(row.getByRole('button', { name: /^Star / })).toBeVisible();
    await refresh(page);
    await expect(emailRow(page, HIKE).getByRole('button', { name: /^Star / })).toBeVisible();
  });

  test('mark as read on a mix of read and unread rows is undone per row', async ({ demoPage: page }) => {
    const before = await unreadBadge(page);
    for (const subject of [HIKE, RECEIPTS, TALK]) await select(page, subject).check();
    await bulk(page, 'Mark as read').click();
    await expect.poll(() => unreadBadge(page)).toBe(before - 2);
    await undo(page, 'Marked 3 messages as read').click();
    await expect.poll(() => unreadBadge(page)).toBe(before);
  });

  test('a label change from the open message can be undone', async ({ demoPage: page }) => {
    await openEmail(page, RECEIPTS);
    await main(page).locator('header').getByRole('button', { name: 'Labels' }).click();
    await page.getByRole('menuitemcheckbox', { name: 'Receipts' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('list', { name: 'Labels on this message' })).toContainText('Receipts');
    await undo(page, 'Labelled 1 message "Receipts"').click();
    await expect(page.getByRole('list', { name: 'Labels on this message' })).toHaveCount(0);
  });

  test('bulk archive of three rows is one undo and brings all three back', async ({ demoPage: page }) => {
    const before = await emailRows(page).count();
    for (const subject of [HIKE, RECEIPTS, TALK]) await select(page, subject).check();
    await bulk(page, 'Archive').click();
    await expect(emailRows(page)).toHaveCount(before - 3);
    await undo(page, 'Archived 3 messages').click();
    await expect(emailRows(page)).toHaveCount(before);
    for (const subject of [HIKE, RECEIPTS, TALK]) await expect(emailRow(page, subject)).toBeVisible();
  });

  test('opening a message marks it read without a toast', async ({ demoPage: page }) => {
    await openEmail(page, HIKE);
    await expect(toast(page, /Marked as read/)).toHaveCount(0);
  });
});

test.describe('Trash and Spam', () => {
  test('Trash lists trashed mail and a message trashed from the inbox shows up there', async ({ demoPage: page }) => {
    await goTo(page, 'trash');
    await expect(emailRow(page, TRASHED)).toBeVisible();
    await expect(emailRow(page, TRASHED_TWO)).toBeVisible();
    await goTo(page, 'inbox');
    await select(page, HIKE).check();
    await bulk(page, 'Move to trash').click();
    await goTo(page, 'trash');
    await expect(emailRow(page, HIKE)).toBeVisible();
  });

  test('Move to inbox restores a trashed message to the inbox', async ({ demoPage: page }) => {
    await goTo(page, 'trash');
    await select(page, TRASHED).check();
    await bulk(page, 'Move to inbox').click();
    await expect(toast(page, 'Moved 1 message to inbox')).toBeVisible();
    await expect(emailRow(page, TRASHED)).toHaveCount(0);
    await goTo(page, 'inbox');
    await expect(emailRow(page, TRASHED)).toBeVisible();
  });

  test('Delete forever asks first, Cancel keeps the message, confirming removes it for good', async ({ demoPage: page }) => {
    await goTo(page, 'trash');
    await select(page, TRASHED_TWO).check();
    await bulk(page, 'Delete forever').click();
    const dialog = page.getByRole('dialog', { name: 'Delete 1 message forever?' });
    await expect(dialog).toContainText('This cannot be undone');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(emailRow(page, TRASHED_TWO)).toBeVisible();
    await bulk(page, 'Delete forever').click();
    await page.getByRole('dialog', { name: 'Delete 1 message forever?' }).getByRole('button', { name: 'Delete forever' }).click();
    await expect(toast(page, 'Deleted 1 message forever')).toBeVisible();
    await expect(emailRow(page, TRASHED_TWO)).toHaveCount(0);
    await expect(toast(page, 'Deleted 1 message forever').getByRole('button', { name: 'Undo' })).toHaveCount(0);
    await refresh(page);
    await expect(emailRow(page, TRASHED_TWO)).toHaveCount(0);
    await expect(emailRow(page, TRASHED)).toBeVisible();
  });

  test('a trashed message opens with Move to inbox and Delete forever, not Archive', async ({ demoPage: page }) => {
    await goTo(page, 'trash');
    await openEmail(page, TRASHED);
    await expect(main(page).getByRole('button', { name: 'Move to inbox' })).toBeVisible();
    await expect(main(page).getByRole('button', { name: 'Delete forever' })).toBeVisible();
    await expect(main(page).getByRole('button', { name: 'Archive', exact: true })).toHaveCount(0);
  });

  test('Spam lists spam and Not spam moves a message to the inbox', async ({ demoPage: page }) => {
    await goTo(page, 'spam');
    await expect(emailRow(page, SPAM)).toBeVisible();
    await select(page, SPAM).check();
    await bulk(page, 'Not spam').click();
    await expect(emailRow(page, SPAM)).toHaveCount(0);
    await goTo(page, 'inbox');
    await expect(emailRow(page, SPAM)).toBeVisible();
  });

  test('trashed and spam mail never leaks into the inbox, Starred or All Mail', async ({ demoPage: page }) => {
    await expect(emailRow(page, TRASHED)).toHaveCount(0);
    await goTo(page, 'all');
    await expect(emailRows(page).first()).toBeVisible();
    await expect(emailRow(page, TRASHED)).toHaveCount(0);
    await expect(emailRow(page, SPAM)).toHaveCount(0);
  });
});

test.describe('navigation', () => {
  test('the sidebar follows Gmail: main views, then More with Important, All Mail, Spam and Trash', async ({ demoPage: page }) => {
    if (!hasSidebar(page)) await openNavDrawer(page);
    const nav = sidebar(page).getByRole('navigation');
    const names = async () => (await nav.getByRole('button').allTextContents()).map((text) => text.replace(/\s*\d+$/, ''));
    const collapsed = await names();
    expect(collapsed.slice(0, 6)).toEqual(['Inbox', 'Starred', 'Snoozed', 'Sent', 'Drafts', 'More']);
    expect(collapsed).not.toContain('Trash');
    await nav.getByRole('button', { name: 'More', exact: true }).click();
    await expect(nav.getByRole('button', { name: 'More', exact: true })).toHaveAttribute('aria-expanded', 'true');
    expect((await names()).slice(5, 11)).toEqual(['More', 'Important', 'All Mail', 'Spam', 'Trash', 'Waiting on reply']);
  });

  test('system label ids are never shown raw anywhere in the sidebar', async ({ demoPage: page }) => {
    if (!hasSidebar(page)) await openNavDrawer(page);
    await expect(sidebar(page).getByText(/CATEGORY_|^INBOX$|^SENT$|^TRASH$|^SPAM$|^DRAFT$|^STARRED$|^UNREAD$/)).toHaveCount(0);
  });

  test('Starred lists starred mail and unstarring there removes the row, with Undo', async ({ demoPage: page }) => {
    await goTo(page, 'starred');
    await expect(emailRow(page, REVIEW)).toBeVisible();
    await expect(emailRow(page, RECEIPTS)).toBeVisible();
    await expect(emailRow(page, HIKE)).toHaveCount(0);
    await emailRow(page, REVIEW).getByRole('button', { name: /^Unstar / }).click();
    await expect(emailRow(page, REVIEW)).toHaveCount(0);
    await undo(page, 'Star removed').click();
    await expect(emailRow(page, REVIEW)).toBeVisible();
  });

  test('All Mail and Important open as list views and the palette goes there too', async ({ demoPage: page }) => {
    await goTo(page, 'important');
    await expect(emailRow(page, 'Re: Quote for a new ordering site?')).toBeVisible();
    await openPalette(page);
    await paletteInput(page).fill('Go to All Mail');
    await paletteOption(page, 'Go to All Mail').click();
    await expect(emailRows(page).first()).toBeVisible();
    await expect(emailRow(page, 'Re: Quote for a new ordering site?').first()).toBeVisible();
  });

  test('a provider without Important hides it from the sidebar and the palette', async ({ page }) => {
    await openDemo(page, demoProfileUrl('imap'));
    if (!hasSidebar(page)) await openNavDrawer(page);
    const nav = sidebar(page).getByRole('navigation');
    await nav.getByRole('button', { name: 'More', exact: true }).click();
    await expect(nav.getByRole('button', { name: 'Trash' })).toBeVisible();
    await expect(nav.getByRole('button', { name: 'Important' })).toHaveCount(0);
    if (!hasSidebar(page)) await page.keyboard.press('Escape');
    await openPalette(page);
    await paletteInput(page).fill('Go to Important');
    await expect(paletteOption(page, 'Go to Important')).toHaveCount(0);
  });
});

test.describe('Sent and Drafts rows', () => {
  test('Sent rows show who the mail went to, not who sent it', async ({ demoPage: page }) => {
    await goTo(page, 'sent');
    await expect(emailRow(page, 'Re: Quote for a new ordering site?')).toContainText('To: Hannah Mercer');
    await expect(emailRow(page, 'dinner thursday?')).toContainText('To: Leo Park');
    await expect(emailRows(page).filter({ hasText: 'Jordan Avery' })).toHaveCount(0);
  });

  test('Drafts rows are marked Draft and show the recipient when there is one', async ({ demoPage: page }) => {
    await goTo(page, 'drafts');
    await expect(emailRow(page, DRAFT_GARETH)).toContainText('Draft, Gareth Holm');
    await expect(emailRow(page, DRAFT_STANDUP)).toContainText('Draft');
    await expect(emailRow(page, DRAFT_STANDUP)).not.toContainText('no recipient');
  });
});

test.describe('drafts never lose work', () => {
  test('closing a half-written message saves a draft that appears in Drafts and reopens', async ({ demoPage: page }) => {
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, subject: 'Keep this draft', body: 'Half a thought' });
    await closeComposer(page);
    await expect(draftToast(page)).toBeVisible();
    await goTo(page, 'drafts');
    await expect(emailRow(page, 'Keep this draft')).toContainText('Draft');
    await emailRow(page, 'Keep this draft').click();
    await expect(composer(page).getByPlaceholder('To')).toHaveValue(/hannah@kestrelfinch\.example/);
    await expect(composer(page).getByPlaceholder('Subject')).toHaveValue('Keep this draft');
    await expect(composer(page).getByPlaceholder('Write your message')).toHaveValue('Half a thought');
  });

  test('closing the same draft twice keeps exactly one draft in Drafts', async ({ demoPage: page }) => {
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, subject: 'Only one copy', body: 'v1' });
    await closeComposer(page);
    await expect(draftToast(page)).toBeVisible();
    await openComposer(page);
    await composer(page).getByPlaceholder('Write your message').fill('v2');
    await closeComposer(page);
    await expect(draftToast(page)).toHaveCount(2);
    await goTo(page, 'drafts');
    await expect(emailRow(page, 'Only one copy')).toHaveCount(1);
    await emailRow(page, 'Only one copy').click();
    await expect(composer(page).getByPlaceholder('Write your message')).toHaveValue('v2');
  });

  test('an AI reply draft that is closed without touching it is saved, not thrown away', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, '/api/ai/draft', (route) => route.fulfill({ json: { draft: 'Friday works for me, see you at the ridge.' } }));
    await openEmail(page, HIKE);
    await main(page).getByRole('button', { name: 'Reply with AI' }).click();
    await page.getByRole('button', { name: 'Draft reply' }).click();
    await expect(composer(page).getByPlaceholder('Write your message')).toHaveValue('Friday works for me, see you at the ridge.');
    await closeComposer(page);
    await expect(draftToast(page)).toBeVisible();
    await goTo(page, 'drafts');
    await emailRow(page, 'Re: Saturday hike?').click();
    await expect(composer(page).getByPlaceholder('Write your message')).toHaveValue('Friday works for me, see you at the ridge.');
  });

  test('closing an untouched reply or an empty composer saves nothing', async ({ demoPage: page }) => {
    await openEmail(page, HIKE);
    await main(page).getByRole('button', { name: 'Reply', exact: true }).click();
    await closeComposer(page);
    await openComposer(page);
    await composer(page).getByPlaceholder('Subject').fill('    ');
    await closeComposer(page);
    await expect(draftToast(page)).toHaveCount(0);
    await goTo(page, 'drafts');
    await expect(emailRows(page)).toHaveCount(2);
  });

  test('starting another message while one is half written saves the first as a draft', async ({ demoPage: page }) => {
    await openEmail(page, HIKE);
    await main(page).getByRole('button', { name: 'Reply', exact: true }).click();
    await composer(page).getByPlaceholder('Write your message').fill('Draft one, do not lose me');
    await openPalette(page);
    await paletteInput(page).fill('Forward');
    await paletteOption(page, /^Forward/).first().click();
    await expect(composer(page).getByPlaceholder('Subject')).toHaveValue('Fwd: Saturday hike?');
    await expect(draftToast(page)).toBeVisible();
    await goTo(page, 'drafts');
    await expect(emailRow(page, 'Re: Saturday hike?')).toHaveCount(1);
  });

  test('Discard draft in the composer deletes the saved draft too', async ({ demoPage: page }) => {
    await openComposer(page);
    await fillComposer(page, { to: RECIPIENT, subject: 'Bin this one', body: 'x' });
    await closeComposer(page);
    await expect(draftToast(page)).toBeVisible();
    await openComposer(page);
    await composer(page).getByRole('button', { name: 'Discard draft' }).click();
    await goTo(page, 'drafts');
    await refresh(page);
    await expect(emailRow(page, 'Bin this one')).toHaveCount(0);
  });

  test('sending a saved draft removes it from Drafts and delivers it', async ({ page }) => {
    await openClockedDemo(page);
    await goTo(page, 'drafts');
    await emailRow(page, DRAFT_GARETH).click();
    await expect(composer(page).getByPlaceholder('Subject')).toHaveValue(DRAFT_GARETH);
    await expect(composer(page).getByPlaceholder('Write your message')).toHaveValue(/Which host are the order emails sent from\?/);
    await sendComposer(page);
    await page.clock.fastForward(UNDO_WINDOW_MS + 1_000);
    await expect(toast(page, 'Demo: not sent.')).toBeVisible({ timeout: SEND_SETTLE_TIMEOUT });
    await goTo(page, 'drafts');
    await expect(emailRow(page, DRAFT_GARETH)).toHaveCount(0);
    await goTo(page, 'sent');
    await expect(emailRow(page, DRAFT_GARETH)).toHaveCount(1);
  });

  test('Discard draft on a Drafts row removes it', async ({ demoPage: page }) => {
    await goTo(page, 'drafts');
    await select(page, DRAFT_STANDUP).check();
    await bulk(page, 'Discard drafts').click();
    await expect(toast(page, 'Discarded 1 draft')).toBeVisible();
    await expect(emailRow(page, DRAFT_STANDUP)).toHaveCount(0);
    await refresh(page);
    await expect(emailRow(page, DRAFT_STANDUP)).toHaveCount(0);
    await expect(emailRow(page, DRAFT_GARETH)).toBeVisible();
  });
});

test.describe('search stays out of the list', () => {
  test('typing a search that reaches older mail never changes the inbox rows or the unread badge', async ({ demoPage: page }) => {
    const rows = await emailRows(page).count();
    const badge = await unreadBadge(page);
    await searchBox(page).fill('Staging is flaky');
    await expect(emailRow(page, 'Staging is flaky again')).toBeVisible();
    await searchBox(page).fill('');
    await expect(emailRows(page)).toHaveCount(rows);
    await expect.poll(() => unreadBadge(page)).toBe(badge);
    await expect(emailRow(page, 'Staging is flaky again')).toHaveCount(0);
  });

  test('results have a title and scope and no dead Load more', async ({ demoPage: page }) => {
    await searchBox(page).fill('Staging is flaky');
    await expect(emailRow(page, 'Staging is flaky again')).toBeVisible();
    await expect(main(page).getByText('Results for “Staging is flaky”')).toBeVisible();
    await expect(main(page)).toContainText('in Inbox');
    await expect(page.getByRole('button', { name: /^Load more/ })).toHaveCount(0);
  });

  test('a search in Sent says so and is scoped to Sent', async ({ demoPage: page }) => {
    await goTo(page, 'sent');
    await searchBox(page).fill('Handoff');
    await expect(emailRow(page, 'Handoff notes for the joinery site')).toBeVisible();
    await expect(main(page)).toContainText('in Sent');
    await expect(emailRow(page, 'Handoff')).toHaveCount(1);
  });

  test('while the AI search is being reviewed the list below is replaced by a prompt, not left stale', async ({ demoPage: page, aiCalls }) => {
    await mockAi(page, aiCalls, '/api/ai/search', (route) => route.fulfill({ json: searchTranslation({ from: ['hannah'] }) }));
    await page.getByRole('button', { name: 'Search with AI' }).click();
    await aiSearchBox(page).fill('mail from Hannah');
    await aiSearchBox(page).press('Enter');
    await expect(page.getByRole('textbox', { name: 'Gmail search query' })).toBeVisible();
    await expect(main(page).getByText('Review your search')).toBeVisible();
    await expect(emailRows(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(emailRows(page).first()).toBeVisible();
    await expect(main(page).getByText('Review your search')).toHaveCount(0);
  });
});

test.describe('selecting many rows', () => {
  test('shift-click selects the whole range between two rows', async ({ demoPage: page }) => {
    const boxes = checkboxes(page);
    await boxes.nth(1).check();
    await boxes.nth(5).click({ modifiers: ['Shift'] });
    await expect(toolbar(page)).toContainText('5 messages selected');
    for (const index of [1, 2, 3, 4, 5]) await expect(boxes.nth(index)).toBeChecked();
    await expect(boxes.nth(0)).not.toBeChecked();
    await expect(boxes.nth(6)).not.toBeChecked();
  });

  test('shift-click with nothing selected before selects just that row', async ({ demoPage: page }) => {
    await checkboxes(page).nth(3).click({ modifiers: ['Shift'] });
    await expect(toolbar(page)).toContainText('1 message selected');
  });

  test('selecting every loaded row offers to select every message in the view, and does', async ({ demoPage: page }) => {
    const loaded = await emailRows(page).count();
    await page.getByRole('checkbox', { name: 'Choose all loaded messages' }).check();
    const banner = page.getByRole('status').filter({ hasText: `All ${loaded} loaded messages are selected.` });
    await expect(banner).toBeVisible();
    const everything = banner.getByRole('button', { name: /^Select all \d+ messages in Inbox$/ });
    const total = Number(((await everything.textContent()) ?? '').replace(/\D/g, ''));
    expect(total).toBeGreaterThan(loaded);
    await everything.click();
    await expect(toolbar(page)).toContainText(`${total} messages selected`);
    await expect(page.getByRole('status').filter({ hasText: `All ${total} messages in Inbox are selected.` })).toBeVisible();
  });

  test('the select-all offer disappears as soon as the selection is no longer the whole view', async ({ demoPage: page }) => {
    await page.getByRole('checkbox', { name: 'Choose all loaded messages' }).check();
    await expect(page.getByRole('button', { name: /^Select all \d+ messages in Inbox$/ })).toBeVisible();
    await checkboxes(page).first().uncheck();
    await expect(page.getByRole('button', { name: /^Select all \d+ messages in Inbox$/ })).toHaveCount(0);
  });

  test('selecting everything and archiving it clears the whole inbox and Undo restores it', async ({ demoPage: page }) => {
    await page.getByRole('checkbox', { name: 'Choose all loaded messages' }).check();
    await page.getByRole('button', { name: /^Select all \d+ messages in Inbox$/ }).click();
    await bulk(page, 'Archive').click();
    await expect(toast(page, /^Archived \d+ messages/)).toBeVisible();
    await expect(emailRows(page)).toHaveCount(0);
    await undo(page, /^Archived \d+ messages/).click();
    await expect(emailRows(page).first()).toBeVisible();
  });
});

test.describe('command palette mail actions', () => {
  test('with nothing open the list starts with New message and the Go to commands, not Insights', async ({ demoPage: page }) => {
    await openPalette(page);
    const options = palette(page).getByRole('option');
    await expect(options.first()).toContainText('New message');
    await expect(options.nth(1)).toContainText('Go to Inbox');
    await expect(paletteOption(page, /^(Archive|Reply|Move to trash)/)).toHaveCount(0);
  });

  test('every row of the list is shown whole, never cut in half at the bottom', async ({ demoPage: page }) => {
    await openPalette(page);
    const list = palette(page).getByRole('listbox');
    const options = palette(page).getByRole('option');
    expect(await options.count()).toBeGreaterThan(8);
    const listBox = await list.boundingBox();
    const optionBox = await options.first().boundingBox();
    const rows = ((listBox?.height ?? 0) - 16) / (optionBox?.height ?? 1);
    expect(Math.abs(rows - Math.round(rows))).toBeLessThan(0.05);
  });

  test('the open message can be marked unread and moved to trash from the palette', async ({ demoPage: page }) => {
    await openEmail(page, HIKE);
    await openPalette(page);
    await paletteInput(page).fill('Mark as unread');
    await paletteOption(page, /^Mark as unread/).first().click();
    await expect(toast(page, 'Marked as unread')).toBeVisible();
    await openEmail(page, HIKE);
    await openPalette(page);
    await paletteInput(page).fill('Move to trash');
    await paletteOption(page, /^Move to trash/).first().click();
    await expect(toast(page, 'Moved to trash')).toBeVisible();
    await expect(emailRow(page, HIKE)).toHaveCount(0);
  });

  test('selected rows are the target of the palette actions', async ({ demoPage: page }) => {
    await select(page, HIKE).check();
    await select(page, TALK).check();
    await openPalette(page);
    await paletteInput(page).fill('Archive');
    await paletteOption(page, /^Archive/).first().click();
    await expect(toast(page, 'Archived 2 messages')).toBeVisible();
    await expect(emailRow(page, HIKE)).toHaveCount(0);
    await expect(emailRow(page, TALK)).toHaveCount(0);
    await expect(emailRow(page, RECEIPTS)).toBeVisible();
  });

  test('selected rows can be labelled from the palette, and Reply needs a single message', async ({ demoPage: page }) => {
    await select(page, HIKE).check();
    await select(page, TALK).check();
    await openPalette(page);
    await paletteInput(page).fill('Reply');
    await expect(paletteOption(page, /^Reply/)).toHaveCount(0);
    await paletteInput(page).fill('Apply label');
    await paletteOption(page, 'Apply label...').click();
    await paletteOption(page, 'Hiking').click();
    await expect(toast(page, 'Labelled Hiking')).toBeVisible();
  });

  test('in Trash the palette offers Move to inbox and Delete forever instead of Archive', async ({ demoPage: page }) => {
    await goTo(page, 'trash');
    await select(page, TRASHED).check();
    await openPalette(page);
    await paletteInput(page).fill('Move to inbox');
    await expect(paletteOption(page, /^Move to inbox/)).toHaveCount(1);
    await paletteInput(page).fill('Delete forever');
    await expect(paletteOption(page, /^Delete forever/)).toHaveCount(1);
    await paletteInput(page).fill('Archive');
    await expect(paletteOption(page, /^Archive/)).toHaveCount(0);
  });
});

test.describe('open thread position', () => {
  test('a conversation opens with the top of its newest message in view, never scrolled past it', async ({ demoPage: page }) => {
    await openEmail(page, 'Re: Quote for a new ordering site?');
    const messages = main(page).getByRole('article');
    await expect(messages).toHaveCount(3);
    const newest = messages.last();
    await expect(newest).toBeInViewport();
    const scroller = main(page).locator('div.overflow-y-auto').filter({ has: messages.first() }).first();
    const [scrollerBox, newestBox] = [await scroller.boundingBox(), await newest.boundingBox()];
    expect((newestBox?.y ?? 0) - (scrollerBox?.y ?? 0)).toBeGreaterThanOrEqual(-4);
  });
});
