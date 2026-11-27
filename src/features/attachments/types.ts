import type { EmailAttachment } from '@/types/email';

type AttachmentMeta = {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
};

export type ComposeAttachment =
  | (AttachmentMeta & { kind: 'file'; file: Blob })
  | (AttachmentMeta & { kind: 'gmail'; source: EmailAttachment });
