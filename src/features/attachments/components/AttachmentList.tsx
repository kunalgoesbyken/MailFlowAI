import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Eye, Loader2, Paperclip } from 'lucide-react';
import { toast } from 'sonner';
import type { EmailAttachment } from '@/types/email';
import { Button } from '@/components/ui/button';
import { plural } from '@/lib/plural';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { fetchAttachmentBytes, saveBytes } from '../fetch';
import { fileIcon } from '../file-icon';
import { MAX_PREVIEW_BYTES, PDF_TYPE, PREVIEWABLE_IMAGE_TYPES, formatBytes } from '../limits';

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

const errorMessage = (error: unknown): string =>
  error instanceof Error && error.message ? error.message : 'Could not load this attachment';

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
      toast.error(errorMessage(error));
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
      if (request === requestRef.current) setPreview({ attachment, status: 'error', message: errorMessage(error) });
    }
  }, []);

  const closePreview = useCallback(() => {
    requestRef.current++;
    setPreview(null);
  }, []);

  if (!attachments?.length) return null;

  return (
    <section aria-label="Attachments" className="mt-4 border-t border-neutral-200 pt-3 dark:border-neutral-800">
      <p className="mb-2 flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400">
        <Paperclip aria-hidden className="h-3.5 w-3.5" />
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
              className="flex min-h-11 w-full min-w-0 items-center gap-2 rounded-lg border border-neutral-300 px-3 py-1 sm:w-64 dark:border-neutral-700"
            >
              <Icon className="h-5 w-5 shrink-0 text-neutral-600 dark:text-neutral-400" aria-hidden />
              <button
                type="button"
                className="min-w-0 flex-1 text-left"
                onClick={() => (kind ? openPreview(attachment, kind) : download(attachment))}
                title={attachment.filename}
              >
                <bdi className="block truncate text-sm">{attachment.filename}</bdi>
                <span className="block text-xs text-neutral-600 dark:text-neutral-400">{formatBytes(attachment.size)}</span>
              </button>
              {kind && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Preview ${attachment.filename}`}
                  onClick={() => openPreview(attachment, kind)}
                >
                  <Eye />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Download ${attachment.filename}`}
                disabled={isDownloading}
                onClick={() => download(attachment)}
              >
                {isDownloading ? <Loader2 className="animate-spin" /> : <Download />}
              </Button>
            </li>
          );
        })}
      </ul>

      <Dialog open={!!preview} onOpenChange={(open) => !open && closePreview()}>
        <DialogContent className="flex h-[90dvh] max-w-4xl flex-col gap-3 p-4">
          <DialogTitle className="truncate pr-8 text-sm font-medium">{preview?.attachment.filename}</DialogTitle>
          <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto rounded bg-neutral-100 dark:bg-neutral-900">
            {preview?.status === 'loading' && <Loader2 className="h-5 w-5 animate-spin text-neutral-600 dark:text-neutral-400" />}
            {preview?.status === 'error' && <p className="p-6 text-center text-sm text-neutral-600 dark:text-neutral-400">{preview.message}</p>}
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
