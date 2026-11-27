import { describe, expect, it } from 'vitest';
import type { GmailMessage } from '@/types/email';
import { parseRecipients, parseScannedMessage } from './parse-message';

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

describe('parseRecipients', () => {
  it('collects lower cased addresses from To and Cc', () => {
    expect(parseRecipients(gmail([['To', 'Ann <Ann@X.io>, bob@y.io'], ['cc', 'Carl <carl@z.io>']]))).toEqual(['ann@x.io', 'bob@y.io', 'carl@z.io']);
  });

  it('drops entries without an address and tolerates missing headers', () => {
    expect(parseRecipients(gmail([['To', 'undisclosed-recipients:;']]))).toEqual([]);
    expect(parseRecipients(gmail([]))).toEqual([]);
  });
});
