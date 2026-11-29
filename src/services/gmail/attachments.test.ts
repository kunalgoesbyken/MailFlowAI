import { describe, expect, it } from 'vitest';
import { collectAttachments } from './attachments';

const part = (filename: string, mimeType = 'application/pdf') => ({
  partId: '1',
  filename,
  mimeType,
  body: { attachmentId: 'a1', size: 10 },
});

describe('collectAttachments', () => {
  it('removes bidi overrides that could disguise the real extension', () => {
    const [attachment] = collectAttachments('m', { parts: [part('invoice‮fdp.exe')] });
    expect(attachment.filename).toBe('invoicefdp.exe');
  });

  it('keeps non ascii names intact', () => {
    const [attachment] = collectAttachments('m', { parts: [part('Überweisung März 東京.pdf')] });
    expect(attachment.filename).toBe('Überweisung März 東京.pdf');
  });

  it('falls back to a safe type when the declared one is malformed', () => {
    const [attachment] = collectAttachments('m', { parts: [part('a.bin', 'text/html; charset=x')] });
    expect(attachment.mimeType).toBe('application/octet-stream');
  });

  it('reads the content id without its angle brackets and keeps its case', () => {
    const inline = { ...part('logo.png', 'image/png'), headers: [{ name: 'Content-ID', value: ' <Logo.1@Example.com> ' }] };
    const [withId, withoutId] = collectAttachments('m', { parts: [inline, part('a.pdf')] });
    expect(withId.contentId).toBe('Logo.1@Example.com');
    expect(withoutId.contentId).toBeUndefined();
  });

  it('skips parts without a filename', () => {
    expect(collectAttachments('m', { parts: [part('  ')] })).toEqual([]);
  });
});
