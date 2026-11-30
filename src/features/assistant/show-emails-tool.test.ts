import { describe, expect, it, vi } from 'vitest';
import type { ChatContextData } from './chat-request';
import { MAX_LISTED_EMAILS } from './email-list/listed-email';
import type { EmailSummary, MailboxReader } from './mailbox-reader';
import { createEmailShowcase, showEmailsInput } from './show-emails-tool';

const summary = (id: string, overrides: Partial<EmailSummary> = {}): EmailSummary => ({
  id,
  threadId: `t-${id}`,
  from: 'Hannah Voss <hannah@studio.example>',
  subject: `Subject ${id}`,
  date: 'Mon, 30 Nov 2026 03:02:00 +0000',
  snippet: '',
  isUnread: true,
  ...overrides,
});

const recent: ChatContextData['recentEmails'] = [
  { id: 'ctx-1', subject: 'From context', from: 'Leo Park <leo@postbox.example>', date: '2026-11-29T08:00:00.000Z', isUnread: false, snippet: '' },
];

const reader = (emails: EmailSummary[]): MailboxReader => ({
  search: vi.fn(async () => ({ emails, ignoredFilters: [] })),
  read: vi.fn(async (id: string) => ({ ...summary(id), to: '', body: '' })),
  thread: vi.fn(async () => ({ totalMessages: 1, omittedOlderMessages: 0, messages: [{ ...summary('th-1'), to: '', body: '' }] })),
});

const run = (showcase: ReturnType<typeof createEmailShowcase>, emailIds: string[]) =>
  showcase.showEmails.execute?.({ emailIds }, { toolCallId: 'c', messages: [] }) as Promise<{ ok: boolean; emails?: unknown[]; error?: string }>;

describe('showEmails', () => {
  it('shows emails from the app context with the sender name', async () => {
    const result = await run(createEmailShowcase(reader([]), recent), ['ctx-1']);
    expect(result).toMatchObject({ ok: true, emails: [{ id: 'ctx-1', sender: 'Leo Park', subject: 'From context', isUnread: false }] });
  });

  it('shows emails the model found through search, read and thread, in the requested order', async () => {
    const showcase = createEmailShowcase(reader([summary('s-1'), summary('s-2')]), recent);
    await showcase.reader.search({ filters: {} as never, excludeAutomated: false, max: 5 });
    await showcase.reader.read('r-1');
    await showcase.reader.thread('t-1');
    const result = await run(showcase, ['th-1', 's-2', 'r-1', 's-1']);
    expect(result.emails?.map((email) => (email as { id: string }).id)).toStrictEqual(['th-1', 's-2', 'r-1', 's-1']);
  });

  it('drops ids it has never seen and repeated ids', async () => {
    const result = await run(createEmailShowcase(reader([]), recent), ['made-up', 'ctx-1', 'ctx-1']);
    expect(result.emails).toHaveLength(1);
  });

  it('fails when no id is known so the model can correct itself', async () => {
    const result = await run(createEmailShowcase(reader([]), recent), ['made-up']);
    expect(result).toMatchObject({ ok: false });
  });

  it('rejects more ids than the list limit allows', () => {
    const tooMany = Array.from({ length: MAX_LISTED_EMAILS + 1 }, (_, index) => `id-${index}`);
    expect(showEmailsInput.safeParse({ emailIds: tooMany }).success).toBe(false);
  });
});
