import { describe, expect, it } from 'vitest';
import type { Email } from '@/types/email';
import { getThreadStatus } from './thread-status';

const mail = (from: string, time: number): Email => ({
  id: `${from}-${time}`,
  threadId: 't',
  snippet: '',
  subject: 's',
  from: { email: from },
  to: [],
  date: new Date(time),
  body: '',
  isUnread: false,
  labels: [],
});

describe('getThreadStatus', () => {
  const me = 'me@example.com';

  it('is waiting while my message is the newest', () => {
    expect(getThreadStatus([mail('them@x.io', 1), mail(me, 2)], me)).toBe('waiting');
  });

  it('is replied once someone else wrote after my last message', () => {
    expect(getThreadStatus([mail(me, 1), mail('them@x.io', 2)], me)).toBe('replied');
  });

  it('compares the sender case insensitively against a lower cased account', () => {
    expect(getThreadStatus([mail('ME@Example.com', 1)], me)).toBe('waiting');
  });

  it('is unknown when I have no message in the thread', () => {
    expect(getThreadStatus([mail('them@x.io', 1)], me)).toBe('unknown');
    expect(getThreadStatus([], me)).toBe('unknown');
  });

  it('ignores messages with invalid dates', () => {
    expect(getThreadStatus([mail(me, Number.NaN), mail('them@x.io', 5)], me)).toBe('unknown');
    expect(getThreadStatus([mail(me, 1), mail('them@x.io', Number.NaN)], me)).toBe('waiting');
  });

  it('treats an equal timestamp as still waiting', () => {
    expect(getThreadStatus([mail(me, 5), mail('them@x.io', 5)], me)).toBe('waiting');
  });
});
