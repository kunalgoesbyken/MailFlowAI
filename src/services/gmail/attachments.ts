import type { EmailAttachment, GmailMessagePayload } from '@/types/email';
import { cleanFilename, sanitizeMimeType } from '@/lib/file-safety';

const CONTENT_ID_OPEN = '<';
const CONTENT_ID_CLOSE = '>';

const headerValue = (part: GmailMessagePayload, name: string): string =>
  part.headers?.find((h) => h.name.toLowerCase() === name)?.value.trim() ?? '';

const contentIdOf = (part: GmailMessagePayload): string | undefined => {
  const raw = headerValue(part, 'content-id');
  const opened = raw.startsWith(CONTENT_ID_OPEN) ? raw.slice(CONTENT_ID_OPEN.length) : raw;
  const id = (opened.endsWith(CONTENT_ID_CLOSE) ? opened.slice(0, -CONTENT_ID_CLOSE.length) : opened).trim();
  return id || undefined;
};

export const collectAttachments = (messageId: string, payload?: GmailMessagePayload): EmailAttachment[] => {
  const attachments: EmailAttachment[] = [];
  const stack = payload ? [payload] : [];

  while (stack.length) {
    const part = stack.shift()!;
    if (part.parts) stack.unshift(...part.parts);

    const filename = part.filename?.trim();
    const { attachmentId, data, size } = part.body ?? {};
    if (!filename || (!attachmentId && !data)) continue;

    attachments.push({
      messageId,
      partId: part.partId ?? String(attachments.length),
      attachmentId,
      inlineData: attachmentId ? undefined : data,
      filename: cleanFilename(filename),
      mimeType: sanitizeMimeType(part.mimeType ?? ''),
      size: size ?? 0,
      contentId: contentIdOf(part),
    });
  }

  return attachments;
};
