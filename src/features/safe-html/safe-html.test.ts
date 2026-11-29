import { describe, expect, it } from 'vitest';
import { contentIdFromSrc, hasRemoteCssUrl } from './sanitize';
import { buildSrcdoc } from './srcdoc';
import { isTrackerUrl } from './trackers';

const policyOf = (srcdoc: string): string => srcdoc.match(/Content-Security-Policy" content="([^"]+)"/)?.[1] ?? '';

describe('buildSrcdoc', () => {
  const build = (allowRemoteImages: boolean) =>
    buildSrcdoc({ body: '<p>hi</p>', theme: 'light', allowRemoteImages, showQuotes: false });

  it('blocks every remote load and all scripts until images are allowed', () => {
    const policy = policyOf(build(false));
    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain('img-src data:;');
    expect(policy).not.toContain('https:');
    expect(policy).not.toContain('script-src');
  });

  it('only opens image loading when the reader allows it', () => {
    const policy = policyOf(build(true));
    expect(policy).toContain('img-src data: https: http:');
    expect(policy).toContain("default-src 'none'");
  });

  it('lets the browser pick the text direction of the message', () => {
    expect(build(false)).toContain('<body dir="auto">');
  });
});

describe('hasRemoteCssUrl', () => {
  it('finds remote urls in any quoting style', () => {
    expect(hasRemoteCssUrl('background: url(https://t.example/p.gif)')).toBe(true);
    expect(hasRemoteCssUrl("background-image: url( 'http://t.example/p.gif' )")).toBe(true);
    expect(hasRemoteCssUrl('background:URL("//t.example/p.gif")')).toBe(true);
  });

  it('ignores inline data and plain colors', () => {
    expect(hasRemoteCssUrl('background: url(data:image/png;base64,AAAA)')).toBe(false);
    expect(hasRemoteCssUrl('color: red')).toBe(false);
  });
});

describe('isTrackerUrl', () => {
  it('matches tracker hosts and their subdomains', () => {
    expect(isTrackerUrl(new URL('https://mailtrack.io/trace/x.png'))).toBe(true);
    expect(isTrackerUrl(new URL('https://eu.mailtrack.io/x.png'))).toBe(true);
    expect(isTrackerUrl(new URL('https://notmailtrack.io/x.png'))).toBe(false);
  });

  it('matches open tracking paths on any host', () => {
    expect(isTrackerUrl(new URL('https://news.example.com/wf/open?id=1'))).toBe(true);
    expect(isTrackerUrl(new URL('https://cdn.example.com/logo.png'))).toBe(false);
  });
});

describe('contentIdFromSrc', () => {
  it('reads cid urls in any case and decodes them', () => {
    expect(contentIdFromSrc(' CID:logo%40example.com ')).toBe('logo@example.com');
    expect(contentIdFromSrc('cid:%E0%A4')).toBe('%E0%A4');
  });

  it('ignores other urls', () => {
    expect(contentIdFromSrc('https://example.com/a.png')).toBeNull();
  });
});
