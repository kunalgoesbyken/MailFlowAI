import { describe, expect, it } from 'vitest';
import { senderKey } from './sender-key';
import { DEFAULT_FILTERS, filterSenders, groupBySender, isInInbox, sortSenders } from './senders';
import type { ScannedMessage, SenderStats, UnsubscribeInfo } from './types';

const unsubscribe = (url: string): UnsubscribeInfo => ({ httpsUrl: url, oneClick: false });

const message = (id: string, senderEmail: string, overrides: Partial<ScannedMessage> = {}): ScannedMessage => ({
  id,
  threadId: `t-${id}`,
  labelIds: ['INBOX'],
  senderEmail,
  senderKey: senderKey(senderEmail),
  senderName: senderEmail,
  subject: '',
  snippet: '',
  dateMs: 1000,
  hasReplyHeaders: false,
  isAutomated: false,
  unsubscribe: null,
  ...overrides,
});

describe('groupBySender', () => {
  it('groups by sender with counts, unread counts and read rate', () => {
    const [group] = groupBySender([
      message('1', 'a@x.io', { labelIds: ['INBOX', 'UNREAD'] }),
      message('2', 'a@x.io'),
      message('3', 'a@x.io'),
      message('4', 'a@x.io'),
    ]);
    expect(group).toMatchObject({ email: 'a@x.io', count: 4, unreadCount: 1, readRate: 0.75, messageIds: ['1', '2', '3', '4'] });
  });

  it('returns an empty list for no messages', () => {
    expect(groupBySender([])).toEqual([]);
  });

  it('keeps senders separate', () => {
    expect(groupBySender([message('1', 'a@x.io'), message('2', 'b@x.io')]).map((group) => group.email)).toEqual(['a@x.io', 'b@x.io']);
  });

  it('takes the latest name and unsubscribe info regardless of message order', () => {
    const newest = message('new', 'a@x.io', { dateMs: 3000, senderName: 'Newest', unsubscribe: unsubscribe('https://n.example/u') });
    const oldest = message('old', 'a@x.io', { dateMs: 1000, senderName: 'Oldest', unsubscribe: unsubscribe('https://o.example/u') });
    for (const input of [[newest, oldest], [oldest, newest]]) {
      const [group] = groupBySender(input);
      expect(group.name).toBe('Newest');
      expect(group.unsubscribe?.httpsUrl).toBe('https://n.example/u');
      expect(group.lastReceivedMs).toBe(3000);
    }
  });

  it('keeps an older unsubscribe link when the newest message has none', () => {
    const [group] = groupBySender([
      message('new', 'a@x.io', { dateMs: 3000 }),
      message('old', 'a@x.io', { dateMs: 1000, unsubscribe: unsubscribe('https://o.example/u') }),
    ]);
    expect(group.unsubscribe?.httpsUrl).toBe('https://o.example/u');
  });

  it('merges case, plus tag and IDN spellings of one mailbox and shows the newest spelling', () => {
    const groups = groupBySender([
      message('1', 'news+promo@shop.io', { dateMs: 1000 }),
      message('2', 'News+Weekly@Shop.IO', { dateMs: 2000 }),
      message('3', 'news@shop.io', { dateMs: 3000 }),
      message('4', 'info@bücher.de', { dateMs: 1000 }),
      message('5', 'info@xn--bcher-kva.de', { dateMs: 500 }),
    ]);
    expect(groups.map((group) => [group.email, group.count])).toEqual([
      ['news@shop.io', 3],
      ['info@bücher.de', 2],
    ]);
  });

  it('does not lose the name when the newest message has an empty one', () => {
    const [group] = groupBySender([
      message('old', 'a@x.io', { dateMs: 1000, senderName: 'Ann' }),
      message('new', 'a@x.io', { dateMs: 2000, senderName: '' }),
    ]);
    expect(group.name).toBe('Ann');
  });
});

describe('isInInbox', () => {
  it('requires INBOX and excludes trashed mail', () => {
    expect(isInInbox(message('1', 'a', { labelIds: ['INBOX'] }))).toBe(true);
    expect(isInInbox(message('1', 'a', { labelIds: ['INBOX', 'TRASH'] }))).toBe(false);
    expect(isInInbox(message('1', 'a', { labelIds: ['SENT'] }))).toBe(false);
  });
});

const stats = (email: string, overrides: Partial<SenderStats> = {}): SenderStats => ({
  key: senderKey(email),
  email,
  name: email,
  count: 1,
  unreadCount: 0,
  readRate: 1,
  lastReceivedMs: 0,
  unsubscribe: null,
  messageIds: [],
  ...overrides,
});

describe('filterSenders', () => {
  const senders = [
    stats('news@shop.io', { name: 'Shop News', unsubscribe: unsubscribe('https://s.example/u'), unreadCount: 3 }),
    stats('friend@mail.io', { name: 'Old Friend' }),
  ];

  it('returns everything for the default filters', () => {
    expect(filterSenders(senders, DEFAULT_FILTERS)).toHaveLength(2);
  });

  it('matches the query against email and name, case insensitively and trimmed', () => {
    expect(filterSenders(senders, { ...DEFAULT_FILTERS, query: '  SHOP ' }).map((s) => s.email)).toEqual(['news@shop.io']);
    expect(filterSenders(senders, { ...DEFAULT_FILTERS, query: 'friend' }).map((s) => s.email)).toEqual(['friend@mail.io']);
    expect(filterSenders(senders, { ...DEFAULT_FILTERS, query: 'nobody' })).toEqual([]);
  });

  it('ignores accents and case in the query', () => {
    const people = [stats('jose@x.io', { name: 'José Álvarez' }), stats('zoe@x.io', { name: 'Zoë' })];
    expect(filterSenders(people, { ...DEFAULT_FILTERS, query: 'jose alvarez' }).map((s) => s.email)).toEqual(['jose@x.io']);
    expect(filterSenders(people, { ...DEFAULT_FILTERS, query: 'ZOE' }).map((s) => s.email)).toEqual(['zoe@x.io']);
  });

  it('combines the toggles', () => {
    expect(filterSenders(senders, { ...DEFAULT_FILTERS, unsubscribableOnly: true })).toHaveLength(1);
    expect(filterSenders(senders, { ...DEFAULT_FILTERS, unreadOnly: true })).toHaveLength(1);
    expect(filterSenders(senders, { query: 'friend', unsubscribableOnly: true, unreadOnly: false })).toEqual([]);
  });
});

describe('sortSenders', () => {
  const senders = [
    stats('b@x.io', { name: 'Bob', count: 5, unreadCount: 1, readRate: 0.8, lastReceivedMs: 20 }),
    stats('a@x.io', { name: '', count: 10, unreadCount: 9, readRate: 0.1, lastReceivedMs: 10 }),
    stats('c@x.io', { name: 'Carl', count: 10, unreadCount: 5, readRate: 0.1, lastReceivedMs: 30 }),
  ];
  const order = (sort: Parameters<typeof sortSenders>[1]) => sortSenders(senders, sort).map((s) => s.email);

  it('sorts by each key', () => {
    expect(order('count')).toEqual(['a@x.io', 'c@x.io', 'b@x.io']);
    expect(order('unread')).toEqual(['a@x.io', 'c@x.io', 'b@x.io']);
    expect(order('recent')).toEqual(['c@x.io', 'b@x.io', 'a@x.io']);
    expect(order('name')).toEqual(['a@x.io', 'b@x.io', 'c@x.io']);
  });

  it('sorts names with accents and numbers the way people read them', () => {
    const named = [stats('a', { name: 'Zed' }), stats('b', { name: 'émile' }), stats('c', { name: 'Shop 10' }), stats('d', { name: 'Shop 2' })];
    expect(sortSenders(named, 'name').map((s) => s.name)).toEqual(['émile', 'Shop 2', 'Shop 10', 'Zed']);
  });

  it('sorts least read first and breaks ties by volume', () => {
    expect(order('readRate')).toEqual(['a@x.io', 'c@x.io', 'b@x.io']);
  });

  it('does not mutate its input', () => {
    const copy = [...senders];
    sortSenders(senders, 'recent');
    expect(senders).toEqual(copy);
  });
});
