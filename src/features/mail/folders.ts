import type { ProviderCapabilities } from '@/services/mail/capabilities';
import type { SearchFilters } from '@/services/mail/search/filters';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import type { Scope } from '@/services/mail/types';
import type { Folder } from '@/types/email';

type FolderCapability = 'starred' | 'important' | 'drafts';

type FolderMeta = {
  title: string;
  scope: Scope;
  search: Partial<SearchFilters>;
  capability?: FolderCapability;
  notice?: string;
};

export const FOLDER_META: Record<Folder, FolderMeta> = {
  inbox: { title: 'Inbox', scope: { kind: 'system', label: SYSTEM_LABEL.inbox }, search: { folder: 'inbox' } },
  starred: {
    title: 'Starred',
    scope: { kind: 'system', label: SYSTEM_LABEL.starred },
    search: { status: ['starred'] },
    capability: 'starred',
  },
  sent: { title: 'Sent', scope: { kind: 'system', label: SYSTEM_LABEL.sent }, search: { folder: 'sent' } },
  drafts: {
    title: 'Drafts',
    scope: { kind: 'system', label: SYSTEM_LABEL.draft },
    search: { folder: 'drafts' },
    capability: 'drafts',
  },
  important: {
    title: 'Important',
    scope: { kind: 'system', label: SYSTEM_LABEL.important },
    search: { status: ['important'] },
    capability: 'important',
  },
  all: { title: 'All Mail', scope: { kind: 'all' }, search: {} },
  spam: {
    title: 'Spam',
    scope: { kind: 'system', label: SYSTEM_LABEL.spam },
    search: { folder: 'spam' },
    notice: 'Messages that have been in Spam more than 30 days will be automatically deleted.',
  },
  trash: {
    title: 'Trash',
    scope: { kind: 'system', label: SYSTEM_LABEL.trash },
    search: { folder: 'trash' },
    notice: 'Messages that have been in Trash more than 30 days will be automatically deleted.',
  },
};

export const isFolderSupported = (folder: Folder, capabilities: ProviderCapabilities): boolean => {
  const capability = FOLDER_META[folder].capability;
  return capability === undefined || capabilities[capability];
};
