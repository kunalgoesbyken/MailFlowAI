import { describe, expect, it } from 'vitest';
import type { GmailMessage } from '@/types/email';
import { parseRecipientKeys, parseScannedMessage } from './parse-message';

const gmail = (headers: [string, string][], overrides: Partial<GmailMessage> = {}): GmailMessage => ({
  id: 'm1',
  threadId: 't1',
  labelIds: ['INBOX'],
  snippet: 'snippet',
  payload: { headers: headers.map(([name, value]) => ({ name, value })) },
  ...overrides,
});

describe('parseScannedMessage', () => {
  it('normalises the sender address and name', () => {
    const scanned = parseScannedMessage(gmail([['from', '"Shop" <News@Shop.IO>'], ['Subject', 'Sale']]));
    expect(scanned).toMatchObject({ senderEmail: 'news@shop.io', senderName: 'Shop', subject: 'Sale', snippet: 'snippet' });
  });

  it('keeps a display name that contains a comma or angle brackets in quotes', () => {
    expect(parseScannedMessage(gmail([['From', '"Doe, Jane <CEO>" <jane+news@x.io>']]))).toMatchObject({
      senderEmail: 'jane+news@x.io',
      senderKey: 'jane@x.io',
      senderName: 'Doe, Jane <CEO>',
    });
  });

  it.each([
    [[['In-Reply-To', '<a@x.io>']], true],
    [[['References', '<a@x.io> <b@x.io>']], true],
    [[['In-Reply-To', '  ']], false],
    [[], false],
  ] as [[string, string][], boolean][])('detects reply headers in %j as %s', (headers, expected) => {
    expect(parseScannedMessage(gmail(headers)).hasReplyHeaders).toBe(expected);
  });

  it.each([
    [[['Auto-Submitted', 'auto-generated']], true],
    [[['Auto-Submitted', 'auto-replied; owner-email="a@x.io"']], true],
    [[['Auto-Submitted', 'No']], false],
    [[['Precedence', 'Bulk']], true],
    [[['Precedence', 'list']], true],
    [[['Precedence', 'first-class']], false],
    [[['List-Id', 'News <news.shop.io>']], true],
    [[], false],
  ] as [[string, string][], boolean][])('reads mailing system headers %j as automated %s', (headers, expected) => {
    expect(parseScannedMessage(gmail(headers)).isAutomated).toBe(expected);
  });

  it('falls back to the address as the name for bare senders', () => {
    expect(parseScannedMessage(gmail([['From', 'Solo@X.io']]))).toMatchObject({ senderEmail: 'solo@x.io', senderName: 'solo@x.io' });
  });

  it('groups mail without a usable sender under one placeholder', () => {
    expect(parseScannedMessage(gmail([])).senderEmail).toBe('unknown sender');
    expect(parseScannedMessage(gmail([['From', 'garbage']])).senderEmail).toBe('unknown sender');
  });

  it('prefers internalDate and falls back to the Date header, then zero', () => {
    expect(parseScannedMessage(gmail([], { internalDate: '1700000000000' })).dateMs).toBe(1700000000000);
    expect(parseScannedMessage(gmail([['Date', 'Tue, 03 Mar 2026 10:00:00 +0000']], { internalDate: 'bogus' })).dateMs).toBe(Date.UTC(2026, 2, 3, 10));
    expect(parseScannedMessage(gmail([['Date', 'nope']])).dateMs).toBe(0);
    expect(parseScannedMessage(gmail([], { internalDate: '0' })).dateMs).toBe(0);
  });

  it('parses unsubscribe headers and defaults labels', () => {
    const scanned = parseScannedMessage(
      gmail([['List-Unsubscribe', '<https://x.example/u>'], ['List-Unsubscribe-Post', 'List-Unsubscribe=One-Click']], { labelIds: undefined })
    );
    expect(scanned.unsubscribe).toMatchObject({ httpsUrl: 'https://x.example/u', oneClick: true });
    expect(scanned.labelIds).toEqual([]);
  });
});

describe('parseRecipientKeys', () => {
  it('collects lower cased addresses from To and Cc', () => {
    expect(parseRecipientKeys(gmail([['To', 'Ann <Ann@X.io>, bob@y.io'], ['cc', 'Carl <carl@z.io>']]))).toEqual(['ann@x.io', 'bob@y.io', 'carl@z.io']);
  });

  it('keeps quoted names with commas together and drops plus tags', () => {
    expect(parseRecipientKeys(gmail([['To', '"Doe, Jane" <Jane@X.io>, bob+work@y.io']]))).toEqual(['jane@x.io', 'bob@y.io']);
  });

  it('drops entries without an address and tolerates missing headers', () => {
    expect(parseRecipientKeys(gmail([['To', 'undisclosed-recipients:;']]))).toEqual([]);
    expect(parseRecipientKeys(gmail([]))).toEqual([]);
  });
});
