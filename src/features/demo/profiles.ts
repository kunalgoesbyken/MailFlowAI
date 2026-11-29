import type { ProviderCapabilities } from '@/services/mail/capabilities';
import { GMAIL_CAPABILITIES } from '@/services/mail/gmail/capabilities';
import { SEARCH_FIELDS, type SearchField } from '@/services/mail/search/filters';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import { demoProfileId } from './is-demo';
import { CATEGORY_LABEL } from './label-ids';
import type { DemoProfileId } from './profile-ids';

export type DemoProfile = {
  capabilities: ProviderCapabilities;
  hiddenLabels: readonly string[];
};

const MEGABYTE = 1_000_000;
const IMAP_SEND_LIMIT_MB = 3;
const IMAP_BATCH_LIMIT = 20;
const IMAP_UNSEARCHABLE: readonly SearchField[] = ['category', 'fileType', 'hasAttachment', 'largerThanMb'];

const DEMO_PROFILES: Record<DemoProfileId, DemoProfile> = {
  gmail: { capabilities: GMAIL_CAPABILITIES, hiddenLabels: [] },
  imap: {
    capabilities: {
      ...GMAIL_CAPABILITIES,
      threads: 'none',
      userLabels: 'folders',
      multiLabel: false,
      categories: false,
      searchFields: SEARCH_FIELDS.filter((field) => !IMAP_UNSEARCHABLE.includes(field)),
      nativeSearch: false,
      bulk: 'per-message',
      modifyBatchLimit: IMAP_BATCH_LIMIT,
      maxSendBytes: IMAP_SEND_LIMIT_MB * MEGABYTE,
      counts: false,
      important: false,
    },
    hiddenLabels: [SYSTEM_LABEL.important, ...Object.values(CATEGORY_LABEL)],
  },
};

export const demoProfile = (): DemoProfile => DEMO_PROFILES[demoProfileId()];
