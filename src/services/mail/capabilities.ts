import type { SearchField } from './search/filters';

export type ProviderCapabilities = {
  threads: 'native' | 'derived' | 'none';
  userLabels: 'tags' | 'folders' | 'none';
  multiLabel: boolean;
  categories: boolean;
  searchFields: readonly SearchField[];
  nativeSearch: boolean;
  bulk: 'native' | 'per-message';
  modifyBatchLimit: number;
  stableIds: boolean;
  maxSendBytes: number;
  counts: boolean;
  starred: boolean;
  important: boolean;
  drafts: boolean;
};

export const supportsReplyTracking = (capabilities: ProviderCapabilities): boolean =>
  capabilities.threads === 'native' && capabilities.userLabels === 'tags' && capabilities.multiLabel && capabilities.nativeSearch;
