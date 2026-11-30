import type { EmailAttachment } from '@/types/email';
import { base64UrlToBytes } from '@/lib/base64';
import { DEFAULT_MIME_TYPE, cleanFilename } from '@/lib/file-safety';
import { formatBytes } from '@/lib/format';
import { getMailProvider } from '@/features/flow/mail-service';
import type { OutgoingAttachment } from '@/services/mail/types';
import { MAX_DOWNLOAD_BYTES, OBJECT_URL_REVOKE_DELAY_MS } from './limits';
import type { ComposeAttachment } from './types';

const tooLarge = (size: number): Error =>
  new Error(`This attachment is ${formatBytes(size)}. MailFlow opens files up to ${formatBytes(MAX_DOWNLOAD_BYTES)}, open it in Gmail instead.`);

export const fetchAttachmentBytes = async (attachment: EmailAttachment): Promise<Uint8Array<ArrayBuffer>> => {
  if (attachment.size > MAX_DOWNLOAD_BYTES) throw tooLarge(attachment.size);
  if (attachment.inlineData) return base64UrlToBytes(attachment.inlineData);
  if (!attachment.attachmentId) throw new Error('This attachment has no content');
  const { reader } = await getMailProvider();
  const bytes = await reader.attachment({ messageId: attachment.messageId, attachmentId: attachment.attachmentId });
  if (bytes.byteLength > MAX_DOWNLOAD_BYTES) throw tooLarge(bytes.byteLength);
  return bytes;
};

export const resolveAttachments = async (attachments: ComposeAttachment[]): Promise<OutgoingAttachment[]> => {
  const resolved: OutgoingAttachment[] = [];
  for (const attachment of attachments) {
    const data =
      attachment.kind === 'file'
        ? attachment.file
        : new Blob([await fetchAttachmentBytes(attachment.source)], { type: attachment.mimeType });
    resolved.push({ filename: attachment.filename, mimeType: attachment.mimeType, data });
  }
  return resolved;
};

export const saveBytes = (bytes: Uint8Array<ArrayBuffer>, filename: string): void => {
  const url = URL.createObjectURL(new Blob([bytes], { type: DEFAULT_MIME_TYPE }));
  const link = document.createElement('a');
  link.href = url;
  link.download = cleanFilename(filename);
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), OBJECT_URL_REVOKE_DELAY_MS);
};
