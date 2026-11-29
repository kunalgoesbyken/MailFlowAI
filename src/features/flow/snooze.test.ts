import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SnoozedRecord } from './snooze-store';

const mocks = vi.hoisted(() => ({
  records: [] as SnoozedRecord[],
  modifyError: null as unknown,
}));

vi.mock('@/store', () => ({
  useAppStore: { getState: () => ({ emails: { inbox: [] }, setEmails: () => undefined }) },
}));

vi.mock('./account', () => ({ getAccount: () => 'me@example.org', requireAccount: () => 'me@example.org' }));

vi.mock('./snooze-store', () => ({
  listSnoozed: async () => mocks.records,
  saveSnoozed: async () => undefined,
  removeSnoozed: async (id: string) => {
    mocks.records = mocks.records.filter((record) => record.id !== id);
  },
}));

vi.mock('./mail-service', () => ({
  getMailService: async () => ({
    ensureLabel: async () => 'snoozed-label',
    modifyMessage: async () => {
      if (mocks.modifyError) throw mocks.modifyError;
    },
    getMessage: async () => {
      throw new Error('offline');
    },
    parseMessage: (message: unknown) => message,
  }),
}));

const { wakeDueSnoozed } = await import('./snooze');

const record: SnoozedRecord = { id: 'm1', account: 'me@example.org', threadId: 't1', subject: 'Hi', from: 'A', wakeAt: 0 };

describe('wakeDueSnoozed', () => {
  beforeEach(() => {
    mocks.records = [record];
    mocks.modifyError = null;
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('forgets a snoozed message that no longer exists in Gmail', async () => {
    mocks.modifyError = Object.assign(new Error('Not Found'), { status: 404 });
    expect(await wakeDueSnoozed()).toBe(0);
    expect(mocks.records).toStrictEqual([]);
  });

  it('keeps the record to retry after a temporary failure', async () => {
    mocks.modifyError = Object.assign(new Error('Service Unavailable'), { status: 503 });
    expect(await wakeDueSnoozed()).toBe(0);
    expect(mocks.records).toStrictEqual([record]);
  });

  it('wakes a due message and removes its record', async () => {
    expect(await wakeDueSnoozed()).toBe(1);
    expect(mocks.records).toStrictEqual([]);
  });
});
