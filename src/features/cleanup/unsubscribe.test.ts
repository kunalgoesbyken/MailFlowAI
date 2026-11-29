import { describe, expect, it } from 'vitest';
import { ONE_CLICK_VALUE, parseListUnsubscribe, resolveUnsubscribeAction } from './unsubscribe';

describe('parseListUnsubscribe', () => {
  it('returns null for missing or unusable headers', () => {
    expect(parseListUnsubscribe(undefined)).toBeNull();
    expect(parseListUnsubscribe('')).toBeNull();
    expect(parseListUnsubscribe('no brackets here')).toBeNull();
    expect(parseListUnsubscribe('<ftp://x.example/u>, <javascript:alert(1)>, <not a url>')).toBeNull();
    expect(parseListUnsubscribe('<https://x.example/u')).toBeNull();
  });

  it('reads https, http and mailto targets from one header', () => {
    const info = parseListUnsubscribe('<mailto:leave@x.example?subject=bye>, <https://x.example/u?id=1>, <http://x.example/plain>');
    expect(info).toEqual({
      httpsUrl: 'https://x.example/u?id=1',
      httpUrl: 'http://x.example/plain',
      mailto: { to: 'leave@x.example', subject: 'bye', body: '' },
      oneClick: false,
    });
  });

  it('keeps the first url of each kind', () => {
    const info = parseListUnsubscribe('<https://a.example/1>, <https://b.example/2>');
    expect(info?.httpsUrl).toBe('https://a.example/1');
  });

  it('only enables one click for https urls with the exact post header', () => {
    expect(parseListUnsubscribe('<https://x.example/u>', ONE_CLICK_VALUE)?.oneClick).toBe(true);
    expect(parseListUnsubscribe('<https://x.example/u>', ' list-unsubscribe=one-click ')?.oneClick).toBe(true);
    expect(parseListUnsubscribe('<https://x.example/u>', 'List-Unsubscribe=Other')?.oneClick).toBe(false);
    expect(parseListUnsubscribe('<http://x.example/u>', ONE_CLICK_VALUE)?.oneClick).toBe(false);
    expect(parseListUnsubscribe('<mailto:a@x.example>', ONE_CLICK_VALUE)?.oneClick).toBe(false);
  });

  it('reads the recipient from the to field when the mailto path is empty', () => {
    expect(parseListUnsubscribe('<mailto:?to=leave%40x.example&subject=stop>')?.mailto).toEqual({
      to: 'leave@x.example',
      subject: 'stop',
      body: '',
    });
  });

  describe('mailto hardening', () => {
    const recipient = (value: string) => parseListUnsubscribe(`<${value}>`)?.mailto?.to;

    it('accepts a plain address and takes only the first recipient', () => {
      expect(recipient('mailto:a@x.example')).toBe('a@x.example');
      expect(recipient('mailto:a@x.example,b@y.example')).toBe('a@x.example');
      expect(recipient('mailto:%61@x.example')).toBe('a@x.example');
    });

    it('rejects addresses that could smuggle extra recipients or headers', () => {
      for (const bad of [
        'mailto:a@x.example%0d%0aBcc:evil@y.example',
        'mailto:a@x.example;b@y.example',
        'mailto:a;b@x.example',
        'mailto:"a"@x.example',
        'mailto:a b@x.example',
        'mailto:@x.example',
        'mailto:a@',
        'mailto:a@@x.example',
        'mailto:a@x@y.example',
        'mailto:',
        'mailto:%E0%A4%A@x.example',
      ]) {
        expect(recipient(bad)).toBeUndefined();
      }
    });

    it('rejects over long addresses', () => {
      expect(recipient(`mailto:${'a'.repeat(250)}@x.example`)).toBeUndefined();
    });

    it('flattens subject line breaks, caps lengths and defaults the subject', () => {
      const mailto = parseListUnsubscribe(`<mailto:a@x.example?subject=hello%0D%0ABcc:%20evil&body=${'z'.repeat(2000)}>`)?.mailto;
      expect(mailto?.subject).toBe('hello  Bcc: evil');
      expect(mailto?.body).toHaveLength(1000);
      expect(parseListUnsubscribe('<mailto:a@x.example>')?.mailto?.subject).toBe('unsubscribe');
      expect(parseListUnsubscribe(`<mailto:a@x.example?subject=${'s'.repeat(500)}>`)?.mailto?.subject).toHaveLength(200);
    });

    it('survives malformed percent encoding in parameters', () => {
      const mailto = parseListUnsubscribe('<mailto:a@x.example?subject=%E0%A4%A&body=%ZZ>')?.mailto;
      expect(mailto).toEqual({ to: 'a@x.example', subject: 'unsubscribe', body: '' });
    });
  });
});

describe('resolveUnsubscribeAction', () => {
  it('returns null without info', () => {
    expect(resolveUnsubscribeAction(null)).toBeNull();
    expect(resolveUnsubscribeAction({ oneClick: false })).toBeNull();
  });

  it('prefers one click, then mailto, then a page', () => {
    const mailto = { to: 'a@x.example', subject: 's', body: '' };
    expect(resolveUnsubscribeAction({ oneClick: true, httpsUrl: 'https://x.example/u', mailto })).toEqual({
      kind: 'one-click',
      url: 'https://x.example/u',
    });
    expect(resolveUnsubscribeAction({ oneClick: false, httpsUrl: 'https://x.example/u', mailto })).toEqual({ kind: 'mailto', target: mailto });
    expect(resolveUnsubscribeAction({ oneClick: false, httpsUrl: 'https://x.example/u', httpUrl: 'http://x.example/u' })).toEqual({
      kind: 'page',
      url: 'https://x.example/u',
    });
    expect(resolveUnsubscribeAction({ oneClick: false, httpUrl: 'http://x.example/u' })).toEqual({ kind: 'page', url: 'http://x.example/u' });
  });
});
