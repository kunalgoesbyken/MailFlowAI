import { MAX_SEND_ATTACHMENT_BYTES } from '@/services/gmail/mime';
import type { ProviderCapabilities } from '../capabilities';
import { SEARCH_FIELDS } from '../search/filters';

const GMAIL_BATCH_MODIFY_LIMIT = 1000;

export const GMAIL_CAPABILITIES: ProviderCapabilities = {
  threads: 'native',
  userLabels: 'tags',
  multiLabel: true,
  categories: true,
  searchFields: SEARCH_FIELDS,
  nativeSearch: true,
  bulk: 'native',
  modifyBatchLimit: GMAIL_BATCH_MODIFY_LIMIT,
  stableIds: true,
  maxSendBytes: MAX_SEND_ATTACHMENT_BYTES,
  counts: true,
  starred: true,
  important: true,
  drafts: true,
};
