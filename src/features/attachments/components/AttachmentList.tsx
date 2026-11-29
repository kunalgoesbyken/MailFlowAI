import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Eye, Paperclip } from 'lucide-react';
import type { EmailAttachment } from '@/types/email';
import { messageOf, toastError } from '@/lib/error-message';
import { formatBytes } from '@/lib/format';
import { plural } from '@/lib/plural';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { IconButton } from '@/components/ui/icon-button';
import { Spinner } from '@/components/ui/spinner';
import { fetchAttachmentBytes, saveBytes } from '../fetch';
import { fileIcon } from '../file-icon';
import { MAX_PREVIEW_BYTES, PDF_TYPE, PREVIEWABLE_IMAGE_TYPES } from '../limits';

type PreviewKind = 'image' | 'pdf';

type Preview =
  | { attachment: EmailAttachment; status: 'loading' }
  | { attachment: EmailAttachment; status: 'ready'; url: string; kind: PreviewKind }
  | { attachment: EmailAttachment; status: 'error'; message: string };

const PDF_MAGIC = '%PDF-';

const previewKind = (attachment: EmailAttachment): PreviewKind | null => {
  if (attachment.size > MAX_PREVIEW_BYTES) return null;
  if (PREVIEWABLE_IMAGE_TYPES.has(attachment.mimeType)) return 'image';
  if (attachment.mimeType === PDF_TYPE) return 'pdf';
  return null;
};

const isPdf = (bytes: Uint8Array): boolean =>
  new TextDecoder().decode(bytes.subarray(0, PDF_MAGIC.length)) === PDF_MAGIC;

const LOAD_FAILED = 'Could not load this attachment';

export function AttachmentList({ attachments }: { attachments?: EmailAttachment[] }) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const requestRef = useRef(0);
  const previewUrl = preview?.status === 'ready' ? preview.url : null;

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  useEffect(() => () => {
    requestRef.current++;
  }, []);

  const download = useCallback(async (attachment: EmailAttachment) => {
    setDownloading(attachment.partId);
    try {
      saveBytes(await fetchAttachmentBytes(attachment), attachment.filename);
    } catch (error) {
      toastError(error, LOAD_FAILED);
    } finally {
      setDownloading(null);
    }
  }, []);

  const openPreview = useCallback(async (attachment: EmailAttachment, kind: PreviewKind) => {
    const request = ++requestRef.current;
    setPreview({ attachment, status: 'loading' });
    try {
      const bytes = await fetchAttachmentBytes(attachment);
      if (request !== requestRef.current) return;
      if (kind === 'pdf' && !isPdf(bytes)) {
        setPreview({ attachment, status: 'error', message: 'This file is not a valid PDF. Download it to inspect it.' });
        return;
      }
      const url = URL.createObjectURL(new Blob([bytes], { type: attachment.mimeType }));
      setPreview({ attachment, status: 'ready', url, kind });
    } catch (error) {
      if (request === requestRef.current) setPreview({ attachment, status: 'error', message: messageOf(error, LOAD_FAILED) });
    }
  }, []);

  const closePreview = useCallback(() => {
    requestRef.current++;
    setPreview(null);
  }, []);

  if (!attachments?.length) return null;

  return (
    <section aria-label="Attachments" className="mt-4 border-t border-line pt-3">
      <p className="mb-2 flex items-center gap-1.5 text-xs text-ink-muted">
        <Paperclip aria-hidden className="size-3.5" />
        {plural(attachments.length, 'attachment')}
      </p>
      <ul className="flex flex-wrap gap-2">
        {attachments.map((attachment) => {
          const Icon = fileIcon(attachment.mimeType);
          const kind = previewKind(attachment);
          const isDownloading = downloading === attachment.partId;
          return (
            <li
              key={attachment.partId}
              className="flex min-h-11 w-full min-w-0 items-center gap-2 rounded-lg border border-line px-3 py-1 sm:w-64"
            >
              <Icon className="size-5 shrink-0 text-ink-muted" aria-hidden />
              <button
                type="button"
                className="min-w-0 flex-1 text-left"
                onClick={() => (kind ? openPreview(attachment, kind) : download(attachment))}
                title={attachment.filename}
              >
                <bdi className="block truncate text-sm">{attachment.filename}</bdi>
                <span className="block text-xs text-ink-muted">{formatBytes(attachment.size)}</span>
              </button>
              {kind && (
                <IconButton icon={Eye} label={`Preview ${attachment.filename}`} onClick={() => openPreview(attachment, kind)} />
              )}
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Download ${attachment.filename}`}
                loading={isDownloading}
                onClick={() => download(attachment)}
              >
                {!isDownloading && <Download aria-hidden />}
              </Button>
            </li>
          );
        })}
      </ul>

      <Dialog open={!!preview} onOpenChange={(open) => !open && closePreview()}>
        <DialogContent className="flex h-screen max-h-dialog max-w-4xl flex-col gap-3 p-4">
          <DialogTitle className="truncate pr-8 text-sm font-medium">{preview?.attachment.filename}</DialogTitle>
          <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto rounded bg-surface-muted">
            {preview?.status === 'loading' && <Spinner size="md" className="text-ink-muted" />}
            {preview?.status === 'error' && <p className="p-6 text-center text-sm text-ink-muted">{preview.message}</p>}
            {preview?.status === 'ready' && preview.kind === 'image' && (
              <img src={preview.url} alt={preview.attachment.filename} className="max-h-full max-w-full object-contain" />
            )}
            {preview?.status === 'ready' && preview.kind === 'pdf' && (
              <iframe src={preview.url} title={preview.attachment.filename} className="h-full w-full border-0" />
            )}
          </div>
          {preview && (
            <Button variant="outline" className="self-end" onClick={() => download(preview.attachment)}>
              <Download />
              Download
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
