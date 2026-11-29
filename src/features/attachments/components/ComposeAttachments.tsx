import { useCallback, useRef, useState, type ClipboardEvent, type DragEvent } from 'react';
import { Paperclip, X } from 'lucide-react';
import { toast } from 'sonner';
import { formatBytes } from '@/lib/format';
import { IconButton } from '@/components/ui/icon-button';
import { addComposeFiles, maxSendBytes, useComposeAttachments } from '../compose-store';
import { fileIcon } from '../file-icon';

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
      <IconButton
        type="button"
        icon={Paperclip}
        label="Attach files"
        onClick={() => inputRef.current?.click()}
      />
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
    <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto border-t border-line px-3 py-2">
      {items.map((item) => {
        const Icon = fileIcon(item.mimeType);
        return (
          <span
            key={item.id}
            className="flex max-w-full items-center gap-1.5 rounded-md border border-line py-0.5 pl-2 text-xs"
          >
            <Icon className="size-3.5 shrink-0 text-ink-muted" aria-hidden />
            <span className="max-w-48 truncate" title={item.filename}>{item.filename}</span>
            <span className="shrink-0 text-ink-muted">{formatBytes(item.size)}</span>
            <IconButton type="button" size="sm" icon={X} label={`Remove ${item.filename}`} onClick={() => remove(item.id)} />
          </span>
        );
      })}
      <span className="self-center text-xs tabular-nums text-ink-muted">
        {formatBytes(total)} of {formatBytes(maxSendBytes())}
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
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center border-2 border-dashed border-accent-600 bg-surface/90 text-sm font-medium text-accent-600">
      Drop files to attach
    </div>
  );
}
