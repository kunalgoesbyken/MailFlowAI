import type { EmailAttachment, GmailMessagePayload } from '@/types/email';
import { cleanFilename, sanitizeMimeType } from './mime';

const header = (part: GmailMessagePayload, name: string): string =>
  part.headers?.find((h) => h.name.toLowerCase() === name)?.value.trim().toLowerCase() ?? '';

const isInlinePart = (part: GmailMessagePayload): boolean => {
  const disposition = header(part, 'content-disposition');
  if (disposition) return disposition.startsWith('inline');
  return header(part, 'content-id') !== '';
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
      isInline: isInlinePart(part),
    });
  }

  return attachments;
};
