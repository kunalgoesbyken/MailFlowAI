import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Email, EmailAttachment } from '@/types/email';

const toastError = vi.hoisted(() => vi.fn());
vi.mock('sonner', () => ({ toast: { error: toastError } }));

const { MAX_SEND_ATTACHMENT_BYTES, addComposeFiles, clearComposeAttachments, getComposeAttachments, setForwardedAttachments } =
  await import('./compose-store');

const fileOf = (name: string, size: number, type = 'text/plain'): File => new File([new Uint8Array(size)], name, { type });

const gmailPart = (filename: string, size: number): EmailAttachment => ({
  messageId: 'm1',
  partId: filename,
  attachmentId: `att-${filename}`,
  filename,
  mimeType: 'application/pdf',
  size,
});

const names = (): string[] => getComposeAttachments().map((item) => item.filename);

describe('compose attachments', () => {
  beforeEach(() => clearComposeAttachments());

  it('adds files with a cleaned name and a fallback type', () => {
    addComposeFiles([fileOf('a\r\nb.txt', 3, '')]);
    expect(getComposeAttachments()).toMatchObject([{ kind: 'file', filename: 'ab.txt', mimeType: 'application/octet-stream', size: 3 }]);
  });

  it('leaves out files that would pass the total size limit and says which', () => {
    const half = MAX_SEND_ATTACHMENT_BYTES / 2;
    addComposeFiles([fileOf('one.bin', half), fileOf('two.bin', half), fileOf('three.bin', 1)]);
    expect(names()).toEqual(['one.bin', 'two.bin']);
    expect(toastError).toHaveBeenCalledWith(expect.stringContaining('three.bin'));
  });

  it('keeps adding to what is already attached', () => {
    addComposeFiles([fileOf('one.txt', 1)]);
    addComposeFiles([fileOf('two.txt', 1)]);
    expect(names()).toEqual(['one.txt', 'two.txt']);
  });

  it('replaces the attachments with the forwarded message parts', () => {
    addComposeFiles([fileOf('old.txt', 1)]);
    const email = { attachments: [gmailPart('report.pdf', 10), gmailPart('huge.pdf', MAX_SEND_ATTACHMENT_BYTES)] } as Email;
    setForwardedAttachments(email);
    expect(getComposeAttachments()).toMatchObject([{ kind: 'gmail', filename: 'report.pdf' }]);
    expect(toastError).toHaveBeenCalledWith(expect.stringContaining('huge.pdf'));
  });
});
