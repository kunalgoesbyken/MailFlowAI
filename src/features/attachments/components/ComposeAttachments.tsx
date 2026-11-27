import { useCallback, useRef, useState, type ClipboardEvent, type DragEvent } from 'react';
import { Paperclip, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { MAX_SEND_ATTACHMENT_BYTES } from '@/services/gmail/mime';
import { addComposeFiles, useComposeAttachments } from '../compose-store';
import { fileIcon } from '../file-icon';
import { formatBytes } from '../limits';

const FILES_TYPE = 'Files';
const IMAGE_PREFIX = 'image/';
const TEXT_TYPE = 'text/plain';

const hasFiles = (event: DragEvent): boolean => event.dataTransfer.types.includes(FILES_TYPE);

const droppedFiles = (transfer: DataTransfer): File[] => {
  const files: File[] = [];
  let skippedFolders = 0;
  for (const item of Array.from(transfer.items)) {
    if (item.kind !== 'file') continue;
    if (item.webkitGetAsEntry?.()?.isDirectory) {
      skippedFolders++;
      continue;
    }
    const file = item.getAsFile();
    if (file) files.push(file);
  }
  if (skippedFolders) toast.error('Folders cannot be attached. Drop the files inside instead.');
  return files;
};

export function AttachButton() {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Attach files"
        title={`Attach files (up to ${formatBytes(MAX_SEND_ATTACHMENT_BYTES)} total)`}
        onClick={() => inputRef.current?.click()}
      >
        <Paperclip />
      </Button>
      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        onChange={(event) => {
          addComposeFiles(Array.from(event.target.files ?? []));
          event.target.value = '';
        }}
      />
    </>
  );
}

export function ComposeAttachmentChips() {
  const items = useComposeAttachments((state) => state.items);
  const remove = useComposeAttachments((state) => state.remove);
  if (!items.length) return null;

  const total = items.reduce((sum, item) => sum + item.size, 0);

  return (
    <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto border-t border-neutral-200 px-3 py-2 dark:border-neutral-800">
      {items.map((item) => {
        const Icon = fileIcon(item.mimeType);
        return (
          <span
            key={item.id}
            className="flex max-w-full items-center gap-1.5 rounded-md border border-neutral-200 py-0.5 pl-2 text-xs dark:border-neutral-800"
          >
            <Icon className="h-3.5 w-3.5 shrink-0 text-neutral-500" aria-hidden />
            <span className="max-w-48 truncate" title={item.filename}>{item.filename}</span>
            <span className="shrink-0 text-neutral-500">{formatBytes(item.size)}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              aria-label={`Remove ${item.filename}`}
              onClick={() => remove(item.id)}
            >
              <X />
            </Button>
          </span>
        );
      })}
      <span className="self-center text-xs tabular-nums text-neutral-500">
        {formatBytes(total)} of {formatBytes(MAX_SEND_ATTACHMENT_BYTES)}
      </span>
    </div>
  );
}

export function useAttachmentDrop() {
  const [isDragging, setIsDragging] = useState(false);

  const onDragOver = useCallback((event: DragEvent) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback((event: DragEvent) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false);
  }, []);

  const onDrop = useCallback((event: DragEvent) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    setIsDragging(false);
    addComposeFiles(droppedFiles(event.dataTransfer));
  }, []);

  const onPaste = useCallback((event: ClipboardEvent) => {
    const images = Array.from(event.clipboardData.files).filter((file) => file.type.startsWith(IMAGE_PREFIX));
    if (!images.length) return;
    if (!event.clipboardData.types.includes(TEXT_TYPE)) event.preventDefault();
    addComposeFiles(images);
  }, []);

  return { isDragging, dropHandlers: { onDragOver, onDragLeave, onDrop }, onPaste };
}

export function DropOverlay() {
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center border-2 border-dashed border-accent-500 bg-white/90 text-sm font-medium text-accent-600 dark:bg-neutral-950/90 dark:text-accent-400">
      Drop files to attach
    </div>
  );
}
