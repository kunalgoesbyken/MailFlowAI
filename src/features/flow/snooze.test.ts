import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GmailApiError } from '@/services/gmail/errors';
import type { SnoozedRecord } from './snooze-store';

const mocks = vi.hoisted(() => ({
  stored: [] as SnoozedRecord[],
  modifyFailures: new Map<string, Error>(),
  modified: [] as string[],
  readFails: false,
}));

vi.mock('./account', () => ({
  getAccount: () => 'me@example.com',
  requireAccount: () => 'me@example.com',
}));

vi.mock('./snooze-store', () => ({
  listSnoozed: async (account: string) => mocks.stored.filter((record) => record.account === account),
  saveSnoozed: async (record: SnoozedRecord) => {
    mocks.stored.push(record);
  },
  removeSnoozed: async (id: string) => {
    mocks.stored = mocks.stored.filter((record) => record.id !== id);
  },
}));

vi.mock('./mail-service', () => ({
  getMailService: async () => ({
    ensureLabel: async () => 'snoozed-label',
    modifyMessage: async (id: string) => {
      const failure = mocks.modifyFailures.get(id);
      if (failure) throw failure;
      mocks.modified.push(id);
    },
    getMessage: async (id: string) => {
      if (mocks.readFails) throw new TypeError('Failed to fetch');
      return { id, threadId: `t-${id}` };
    },
    parseMessage: (message: { id: string; threadId: string }) => ({ ...message, labels: ['INBOX'] }),
  }),
}));

import { wakeDueSnoozed } from './snooze';

const NOW = Date.UTC(2026, 10, 27, 12);

const record = (id: string, wakeAt = NOW - 1): SnoozedRecord => ({
  id,
  account: 'me@example.com',
  threadId: `t-${id}`,
  subject: id,
  from: 'Ann',
  wakeAt,
});

describe('wakeDueSnoozed', () => {
  beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mocks.stored = [];
    mocks.modifyFailures = new Map();
    mocks.modified = [];
    mocks.readFails = false;
  });

  it('drops the record of a message Gmail no longer has, without counting it as woken', async () => {
    mocks.stored = [record('gone'), record('here')];
    mocks.modifyFailures.set('gone', new GmailApiError('Failed to modify message: not found', 404));

    expect(await wakeDueSnoozed()).toBe(1);
    expect(mocks.stored).toEqual([]);
    expect(mocks.modified).toEqual(['here']);
  });

  it.each([
    ['a network failure', new TypeError('Failed to fetch')],
    ['a server error', new GmailApiError('Failed to modify message: backend error', 500)],
    ['a rate limit', new GmailApiError('Failed to modify message: rate limited', 429)],
  ])('keeps the record for a retry after %s', async (_label, failure) => {
    mocks.stored = [record('later')];
    mocks.modifyFailures.set('later', failure);

    expect(await wakeDueSnoozed()).toBe(0);
    expect(mocks.stored.map((stored) => stored.id)).toEqual(['later']);
  });

  it('counts a woken message even when it cannot be read back', async () => {
    mocks.stored = [record('offline')];
    mocks.readFails = true;

    expect(await wakeDueSnoozed()).toBe(1);
    expect(mocks.stored).toEqual([]);
    expect(mocks.modified).toEqual(['offline']);
  });

  it('leaves records that are not due yet alone', async () => {
    mocks.stored = [record('future', NOW + 60_000)];
    expect(await wakeDueSnoozed()).toBe(0);
    expect(mocks.modified).toEqual([]);
    expect(mocks.stored).toHaveLength(1);
  });
});
