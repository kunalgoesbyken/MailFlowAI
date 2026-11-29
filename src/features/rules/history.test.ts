import { describe, expect, it, vi } from 'vitest';
import type { HistoryEntry } from './db';
import { canUndo, revertGmailChanges } from './history';

const entry = (overrides: Partial<HistoryEntry> = {}): HistoryEntry => ({
  id: 'h1',
  account: 'me@example.org',
  at: 1,
  messageId: 'm1',
  subject: 'Hello',
  from: 'Someone',
  ruleNames: ['Rule'],
  added: [],
  removed: [],
  addedNames: [],
  snoozedUntil: null,
  draftId: null,
  error: null,
  undoneAt: null,
  ...overrides,
});

const fakeGmail = () => ({ deleteDraft: vi.fn(async () => undefined), modifyMessage: vi.fn(async () => undefined) });

describe('revertGmailChanges', () => {
  it('deletes the reply draft the rule created and swaps the labels back', async () => {
    const gmail = fakeGmail();
    await revertGmailChanges(gmail, entry({ draftId: 'd1', added: ['L1'], removed: ['INBOX'] }));
    expect(gmail.deleteDraft.mock.calls).toEqual([['d1']]);
    expect(gmail.modifyMessage.mock.calls).toEqual([['m1', ['INBOX'], ['L1']]]);
  });

  it('leaves drafts and labels alone when the entry changed nothing', async () => {
    const gmail = fakeGmail();
    await revertGmailChanges(gmail, entry());
    expect(gmail.deleteDraft).not.toHaveBeenCalled();
    expect(gmail.modifyMessage).not.toHaveBeenCalled();
  });
});

describe('canUndo', () => {
  it.each([
    [entry({ draftId: 'd1' }), true],
    [entry({ added: ['STARRED'] }), true],
    [entry({ snoozedUntil: 5 }), true],
    [entry(), false],
    [entry({ draftId: 'd1', undoneAt: 2 }), false],
  ])('returns %s for %j', (value, expected) => {
    expect(canUndo(value)).toBe(expected);
  });
});

describe('revertGmailChanges failures', () => {
  it('keeps the labels untouched when the draft cannot be deleted so the undo can be retried', async () => {
    const gmail = fakeGmail();
    gmail.deleteDraft.mockRejectedValueOnce(new Error('offline'));
    await expect(revertGmailChanges(gmail, entry({ draftId: 'd1', added: ['L1'] }))).rejects.toThrow('offline');
    expect(gmail.modifyMessage).not.toHaveBeenCalled();
  });
});
