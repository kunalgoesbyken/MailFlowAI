import { describe, expect, it, vi } from 'vitest';

const ACCOUNT = 'me@example.org';
const stored: { value: unknown } = { value: [] };

vi.mock('@/lib/idb', () => ({
  belongsTo: () => () => false,
  openIdb: () => ({
    read: async () => stored.value,
    write: async () => undefined,
    deleteWhere: async () => undefined,
  }),
}));

const { listHistory, listLedger, loadSettings } = await import('./db');

const historyEntry = {
  id: 'h1',
  account: ACCOUNT,
  at: 1,
  messageId: 'm1',
  subject: 'Hello',
  from: 'Someone',
  ruleNames: ['Rule'],
  added: [],
  removed: ['INBOX'],
  addedNames: [],
  snoozedUntil: null,
  draftId: null,
  error: null,
  undoneAt: null,
};

describe('rules storage', () => {
  it('drops history rows saved in an older or broken shape instead of crashing the view', async () => {
    const { draftId: _draftId, addedNames: _addedNames, ...olderShape } = historyEntry;
    stored.value = [historyEntry, { ...olderShape, id: 'h2' }, null];
    expect((await listHistory(ACCOUNT)).map((entry) => entry.id)).toEqual(['h1']);
  });

  it('skips ledger rows that cannot be read', async () => {
    const valid = { key: 'k', account: ACCOUNT, ruleId: 'r', messageId: 'm', sentAt: 1, at: 2 };
    stored.value = [valid, { key: 'broken' }];
    expect(await listLedger(ACCOUNT)).toEqual([valid]);
  });

  it('falls back to auto-draft off when the saved settings are unreadable', async () => {
    stored.value = { account: ACCOUNT, autoDraft: 'yes' };
    expect(await loadSettings(ACCOUNT)).toEqual({ account: ACCOUNT, autoDraft: false, autoDraftEnabledAt: null });
  });
});
