import { describe, expect, it, vi } from 'vitest';

const ACCOUNT = 'me@example.org';
const stored: { value: unknown[] } = { value: [] };

vi.mock('@/lib/idb', () => ({
  belongsTo: () => () => false,
  openIdb: () => ({
    read: async () => stored.value,
    write: async () => undefined,
    deleteWhere: async () => undefined,
  }),
}));

const { listSnoozed } = await import('./snooze-store');
const { listReminders } = await import('./reminder-store');

describe('flow storage', () => {
  it('skips snoozed rows that cannot be read and keeps the rest in wake order', async () => {
    const later = { id: 'b', account: ACCOUNT, threadId: 't', subject: 'S', from: 'F', wakeAt: 20 };
    const sooner = { ...later, id: 'a', wakeAt: 10 };
    stored.value = [later, { id: 'broken', account: ACCOUNT, wakeAt: 'soon' }, sooner, undefined];
    expect((await listSnoozed(ACCOUNT)).map((record) => record.id)).toEqual(['a', 'b']);
  });

  it('keeps reminders with or without a notified time and drops broken ones', async () => {
    const reminder = { threadId: 't1', account: ACCOUNT, to: 'a@b.c', subject: 'S', sentAt: 1, remindAt: 2 };
    stored.value = [reminder, { ...reminder, threadId: 't2', notifiedAt: 3 }, { ...reminder, threadId: 't3', remindAt: null }];
    expect((await listReminders(ACCOUNT)).map((item) => item.threadId)).toEqual(['t1', 't2']);
  });
});
