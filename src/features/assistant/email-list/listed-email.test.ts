import { describe, expect, it } from 'vitest';
import { listedFromEmail, listedFromHeaders } from './listed-email';

const HEADERS = { id: 'm1', subject: 'Build #1882 failed', date: 'Mon, 30 Nov 2026 03:02:00 +0000', isUnread: true };

describe('listedFromHeaders', () => {
  it.each([
    ['Shipyard CI <notifications@shipyard.example>', 'Shipyard CI'],
    ['"Park, Leo" <leo@postbox.example>', 'Park, Leo'],
    ['notifications@shipyard.example', 'notifications@shipyard.example'],
    ['"leo@postbox.example" <leo@postbox.example>', 'leo@postbox.example'],
  ])('shows %s as %s', (from, sender) => {
    expect(listedFromHeaders({ ...HEADERS, from })).toStrictEqual({
      id: 'm1',
      sender,
      subject: 'Build #1882 failed',
      date: '2026-11-30T03:02:00.000Z',
      isUnread: true,
    });
  });

  it('keeps the raw text when no address can be read and leaves the date empty when it is invalid', () => {
    expect(listedFromHeaders({ ...HEADERS, from: '', date: 'not a date' })).toMatchObject({ sender: '', date: '' });
  });

  it('collapses control characters and line breaks in the subject', () => {
    expect(listedFromHeaders({ ...HEADERS, from: 'a@b.example', subject: 'Hi\r\nthere\u0000' }).subject).toBe('Hi there');
  });
});

describe('listedFromEmail', () => {
  it('uses the sender name and an ISO date', () => {
    const email = {
      id: 'e1',
      subject: 'Saturday hike?',
      from: { name: 'Leo Park', email: 'leo.park@postbox.example' },
      date: new Date('2026-11-29T08:00:00Z'),
      isUnread: false,
    };
    expect(listedFromEmail(email as never)).toStrictEqual({
      id: 'e1',
      sender: 'Leo Park',
      subject: 'Saturday hike?',
      date: '2026-11-29T08:00:00.000Z',
      isUnread: false,
    });
  });
});
