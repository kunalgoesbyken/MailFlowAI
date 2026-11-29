import { BATCH_MODIFY_LIMIT } from '@/services/gmail/cleanup';
import { MAX_SEND_ATTACHMENT_BYTES } from '@/services/gmail/mime';
import type { ProviderCapabilities } from '../capabilities';
import { SEARCH_FIELDS } from '../search/filters';

export const GMAIL_CAPABILITIES: ProviderCapabilities = {
  threads: 'native',
  userLabels: 'tags',
  multiLabel: true,
  categories: true,
  searchFields: SEARCH_FIELDS,
  nativeSearch: true,
  bulk: 'native',
  modifyBatchLimit: BATCH_MODIFY_LIMIT,
  stableIds: true,
  maxSendBytes: MAX_SEND_ATTACHMENT_BYTES,
  counts: true,
  starred: true,
  important: true,
  drafts: true,
};
