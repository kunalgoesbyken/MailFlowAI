import { describe, expect, it, vi } from 'vitest';
import type { EmailAttachment } from '@/types/email';

const fetchBytes = vi.hoisted(() => vi.fn());
vi.mock('@/features/attachments/fetch', () => ({ fetchAttachmentBytes: fetchBytes }));

const { MAX_INLINE_IMAGE_BYTES, inlineImageParts, loadInlineImages } = await import('./inline-images');

const part = (contentId: string | undefined, mimeType = 'image/png', size = 10): EmailAttachment => ({
  messageId: 'm1',
  partId: contentId ?? 'none',
  attachmentId: `att-${contentId}`,
  filename: 'image.png',
  mimeType,
  size,
  contentId,
});

describe('inlineImageParts', () => {
  const html = '<img src="cid:a@x"><img src="cid:b@x"><img src="cid:svg@x">';

  it('keeps only raster images the message refers to', () => {
    const parts = [part('a@x'), part(undefined), part('unused@x'), part('svg@x', 'image/svg+xml')];
    expect(inlineImageParts(html, parts).map((p) => p.contentId)).toEqual(['a@x']);
  });

  it('stops once the inline image budget is used', () => {
    const half = MAX_INLINE_IMAGE_BYTES / 2;
    const parts = [part('a@x', 'image/png', half), part('b@x', 'image/png', half + 1)];
    expect(inlineImageParts(html, parts).map((p) => p.contentId)).toEqual(['a@x']);
  });
});

describe('loadInlineImages', () => {
  it('maps each content id to a data url and skips parts that fail', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    fetchBytes.mockImplementation(async (attachment: EmailAttachment) => {
      if (attachment.contentId === 'b@x') throw new Error('gone');
      return new Uint8Array([104, 105]);
    });
    const images = await loadInlineImages([part('a@x'), part('b@x')]);
    expect([...images]).toEqual([['a@x', 'data:image/png;base64,aGk=']]);
  });
});
