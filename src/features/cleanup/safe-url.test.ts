import { describe, expect, it } from 'vitest';
import { parseSafeUnsubscribeUrl } from './safe-url';

const ALLOWED = [
  'https://lists.acme-news.net/unsubscribe/abc',
  'https://acme-news.net/u?id=1&x=2',
  'https://unsubscribe.mailer.co.uk/path',
  'https://lists.acme-news.net./unsubscribe',
  'https://münchen-news.de/abmelden',
];

const REFUSED = [
  '',
  'http://lists.acme-news.net/unsubscribe',
  'ftp://lists.acme-news.net/unsubscribe',
  'mailto:unsubscribe@acme-news.net',
  'javascript:alert(1)',
  'not a url',
  'https://user:pass@lists.acme-news.net/unsubscribe',
  'https://lists.acme-news.net:8443/unsubscribe',
  'https://192.168.0.10/unsubscribe',
  'https://127.0.0.1/unsubscribe',
  'https://2130706433/unsubscribe',
  'https://0x7f.1/unsubscribe',
  'https://[::1]/unsubscribe',
  'https://[2001:db8::1]/unsubscribe',
  'https://localhost/unsubscribe',
  'https://intranet/unsubscribe',
  'https://printer.local/unsubscribe',
  'https://nas.home.arpa/unsubscribe',
  'https://app.internal/unsubscribe',
  'https://hidden.onion/unsubscribe',
  `https://acme-news.net/${'a'.repeat(2100)}`,
];

describe('parseSafeUnsubscribeUrl', () => {
  it.each(ALLOWED)('allows %s', (url) => {
    expect(parseSafeUnsubscribeUrl(url).protocol).toBe('https:');
  });

  it.each(REFUSED)('refuses %s', (url) => {
    expect(() => parseSafeUnsubscribeUrl(url)).toThrow('This unsubscribe link is not allowed');
  });
});
