import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Email } from '@/types/email';
import type { Reminder } from './reminder-store';

const mocks = vi.hoisted(() => ({
  account: { current: 'me@example.com' as string | null },
  stored: [] as Reminder[],
  threads: new Map<string, Email[] | Error>(),
}));

vi.mock('./account', () => ({
  getAccount: () => mocks.account.current,
  requireAccount: () => {
    if (!mocks.account.current) throw new Error('Sign in to use this feature');
    return mocks.account.current;
  },
}));

vi.mock('./reminder-store', () => ({
  listReminders: async (account: string) => mocks.stored.filter((reminder) => reminder.account === account),
  saveReminder: async (reminder: Reminder) => {
    mocks.stored = [...mocks.stored.filter((existing) => existing.threadId !== reminder.threadId), reminder];
  },
  removeReminder: async (threadId: string) => {
    mocks.stored = mocks.stored.filter((reminder) => reminder.threadId !== threadId);
  },
}));

vi.mock('./mail-service', () => ({
  getMailService: async () => ({
    getThread: async (threadId: string) => {
      const thread = mocks.threads.get(threadId);
      if (thread instanceof Error) throw thread;
      return thread ?? [];
    },
  }),
}));

import { buildNudgeDraft, countDueReminders, loadWaiting, notifyDueReminders, stopWaiting, trackReply } from './reminders';

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 10, 25, 12);

const reminder = (threadId: string, overrides: Partial<Reminder> = {}): Reminder => ({
  threadId,
  account: 'me@example.com',
  to: 'them@x.io',
  subject: 'Hello',
  sentAt: NOW - 5 * DAY_MS,
  remindAt: NOW - DAY_MS,
  ...overrides,
});

const mail = (from: string, time: number): Email => ({
  id: `${from}${time}`,
  threadId: 't',
  snippet: '',
  subject: '',
  from: { email: from },
  to: [],
  date: new Date(time),
  body: '',
  isUnread: false,
  labels: [],
});

const waitingThread = [mail('me@example.com', NOW - 5 * DAY_MS)];
const repliedThread = [mail('me@example.com', NOW - 5 * DAY_MS), mail('them@x.io', NOW - 4 * DAY_MS)];

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  mocks.account.current = 'me@example.com';
  mocks.stored = [];
  mocks.threads = new Map();
});

describe('trackReply', () => {
  it('stores a reminder due the requested number of days after sending', async () => {
    await trackReply({ threadId: 't1', to: 'them@x.io', subject: 'Hi', afterDays: 3 });
    expect(mocks.stored).toEqual([
      { threadId: 't1', account: 'me@example.com', to: 'them@x.io', subject: 'Hi', sentAt: NOW, remindAt: NOW + 3 * DAY_MS },
    ]);
  });

  it('keeps the local time of day when the reminder crosses a daylight saving change', async () => {
    vi.stubEnv('TZ', 'America/New_York');
    vi.setSystemTime(new Date(2026, 9, 30, 9));
    await trackReply({ threadId: 't1', to: 'a', subject: 's', afterDays: 3 });
    expect(mocks.stored[0].remindAt).toBe(new Date(2026, 10, 2, 9).getTime());
  });

  it('refuses to track when signed out', async () => {
    mocks.account.current = null;
    await expect(trackReply({ threadId: 't1', to: 'a', subject: 's', afterDays: 1 })).rejects.toThrow('Sign in');
    expect(mocks.stored).toEqual([]);
  });

  it('replaces the reminder for a thread that is tracked twice', async () => {
    await trackReply({ threadId: 't1', to: 'a', subject: 's', afterDays: 1 });
    await trackReply({ threadId: 't1', to: 'a', subject: 's', afterDays: 7 });
    expect(mocks.stored).toHaveLength(1);
    expect(mocks.stored[0].remindAt).toBe(NOW + 7 * DAY_MS);
  });
});

describe('countDueReminders', () => {
  it('counts only reminders whose time has come, including the exact moment', async () => {
    mocks.stored = [reminder('a'), reminder('b', { remindAt: NOW }), reminder('c', { remindAt: NOW + 1 })];
    expect(await countDueReminders()).toBe(2);
  });

  it('is zero when signed out and ignores other accounts', async () => {
    mocks.stored = [reminder('a'), reminder('b', { account: 'other@example.com' })];
    expect(await countDueReminders()).toBe(1);
    mocks.account.current = null;
    expect(await countDueReminders()).toBe(0);
  });
});

describe('loadWaiting', () => {
  it('returns waiting and unknown threads and drops the ones that got a reply', async () => {
    mocks.stored = [reminder('waiting'), reminder('replied'), reminder('broken')];
    mocks.threads.set('waiting', waitingThread);
    mocks.threads.set('replied', repliedThread);
    mocks.threads.set('broken', new Error('network'));

    const entries = await loadWaiting();

    expect(entries.map((entry) => [entry.reminder.threadId, entry.status])).toEqual([
      ['waiting', 'waiting'],
      ['broken', 'unknown'],
    ]);
    expect(mocks.stored.map((stored) => stored.threadId)).toEqual(['waiting', 'broken']);
  });

  it('does not touch Gmail when nothing is tracked', async () => {
    expect(await loadWaiting()).toEqual([]);
  });
});

describe('notifyDueReminders', () => {
  it('notifies once per due reminder that is still waiting and marks it notified', async () => {
    mocks.stored = [
      reminder('due'),
      reminder('later', { remindAt: NOW + DAY_MS }),
      reminder('already', { notifiedAt: NOW - 1000 }),
      reminder('answered'),
    ];
    mocks.threads.set('due', waitingThread);
    mocks.threads.set('answered', repliedThread);

    expect(await notifyDueReminders()).toBe(1);
    expect(mocks.stored.find((stored) => stored.threadId === 'due')?.notifiedAt).toBe(NOW);
    expect(mocks.stored.find((stored) => stored.threadId === 'later')?.notifiedAt).toBeUndefined();
    expect(mocks.stored.some((stored) => stored.threadId === 'answered')).toBe(false);

    expect(await notifyDueReminders()).toBe(0);
  });

  it('does not notify for threads it could not check', async () => {
    mocks.stored = [reminder('broken')];
    mocks.threads.set('broken', new Error('offline'));
    expect(await notifyDueReminders()).toBe(0);
    expect(mocks.stored[0].notifiedAt).toBeUndefined();
  });

  it('does nothing when signed out', async () => {
    mocks.account.current = null;
    mocks.stored = [reminder('due')];
    expect(await notifyDueReminders()).toBe(0);
  });
});

describe('stopWaiting', () => {
  it('forgets the reminder', async () => {
    mocks.stored = [reminder('a'), reminder('b')];
    await stopWaiting('a');
    expect(mocks.stored.map((stored) => stored.threadId)).toEqual(['b']);
  });
});

describe('buildNudgeDraft', () => {
  it('prefixes the subject once and addresses the original recipient', () => {
    expect(buildNudgeDraft(reminder('a', { subject: 'Quote' })).subject).toBe('Re: Quote');
    expect(buildNudgeDraft(reminder('a', { subject: 'Re: Quote' })).subject).toBe('Re: Quote');
    expect(buildNudgeDraft(reminder('a')).to).toBe('them@x.io');
  });
});
