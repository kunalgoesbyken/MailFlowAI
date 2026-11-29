import { create } from 'zustand';
import { toast } from 'sonner';
import type { Email } from '@/types/email';
import { getProviderId } from '@/features/flow/account';
import { DEFAULT_MIME_TYPE, cleanFilename } from '@/services/gmail/mime';
import { capabilitiesOf } from '@/services/mail/registry';
import { formatBytes } from './limits';
import type { ComposeAttachment } from './types';

export const maxSendBytes = (): number => capabilitiesOf(getProviderId()).maxSendBytes;

type ComposeAttachmentsState = {
  items: ComposeAttachment[];
  remove: (id: string) => void;
};

export const useComposeAttachments = create<ComposeAttachmentsState>()((set) => ({
  items: [],
  remove: (id) => set((state) => ({ items: state.items.filter((item) => item.id !== id) })),
}));

const totalSize = (items: ComposeAttachment[]): number => items.reduce((sum, item) => sum + item.size, 0);

const appendWithinLimit = (current: ComposeAttachment[], incoming: ComposeAttachment[]): ComposeAttachment[] => {
  const next = [...current];
  const skipped: string[] = [];
  const limit = maxSendBytes();
  let used = totalSize(current);

  for (const item of incoming) {
    if (used + item.size > limit) {
      skipped.push(item.filename);
      continue;
    }
    used += item.size;
    next.push(item);
  }

  if (skipped.length) {
    toast.error(`Attachments can total ${formatBytes(limit)}. Left out: ${skipped.join(', ')}`);
  }
  return next;
};

export const addComposeFiles = (files: File[]): void => {
  const incoming: ComposeAttachment[] = files.map((file) => ({
    id: crypto.randomUUID(),
    kind: 'file',
    file,
    filename: cleanFilename(file.name),
    mimeType: file.type || DEFAULT_MIME_TYPE,
    size: file.size,
  }));
  useComposeAttachments.setState((state) => ({ items: appendWithinLimit(state.items, incoming) }));
};

export const setForwardedAttachments = (email: Email): void => {
  const incoming: ComposeAttachment[] = (email.attachments ?? []).map((source) => ({
    id: crypto.randomUUID(),
    kind: 'gmail',
    source,
    filename: cleanFilename(source.filename),
    mimeType: source.mimeType,
    size: source.size,
  }));
  useComposeAttachments.setState({ items: appendWithinLimit([], incoming) });
};

export const setComposeAttachments = (items: ComposeAttachment[]): void => useComposeAttachments.setState({ items });

export const clearComposeAttachments = (): void => useComposeAttachments.setState({ items: [] });

export const getComposeAttachments = (): ComposeAttachment[] => useComposeAttachments.getState().items;
