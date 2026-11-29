import type { EmailAttachment } from '@/types/email';
import { fetchAttachmentBytes } from '@/features/attachments/fetch';
import { PREVIEWABLE_IMAGE_TYPES } from '@/features/attachments/limits';
import { bytesToBase64 } from '@/services/gmail/base64';
import type { InlineImages } from './sanitize';

export const MAX_INLINE_IMAGE_BYTES = 5_000_000;

export const inlineImageParts = (html: string, attachments: readonly EmailAttachment[] = []): EmailAttachment[] => {
  let budget = MAX_INLINE_IMAGE_BYTES;
  return attachments.filter((attachment) => {
    const { contentId, mimeType, size } = attachment;
    if (!contentId || !PREVIEWABLE_IMAGE_TYPES.has(mimeType) || size > budget || !html.includes(contentId)) return false;
    budget -= size;
    return true;
  });
};

const toDataUrl = async (attachment: EmailAttachment): Promise<[string, string] | null> => {
  try {
    const bytes = await fetchAttachmentBytes(attachment);
    return [attachment.contentId ?? '', `data:${attachment.mimeType};base64,${bytesToBase64(bytes)}`];
  } catch (error) {
    console.warn('Could not load an inline image', error);
    return null;
  }
};

export const loadInlineImages = async (parts: readonly EmailAttachment[]): Promise<InlineImages> => {
  const entries = await Promise.all(parts.map(toDataUrl));
  return new Map(entries.filter((entry): entry is [string, string] => entry !== null));
};
