import type { Email } from '@/types/email';
import type { ProviderCapabilities } from './capabilities';
import type { SearchFilters, SearchField } from './search/filters';
import type { ProviderId } from './provider-id';
import type {
  AccountProfile,
  AttachmentRef,
  LabelChange,
  LabelCounts,
  LabelRef,
  MessageMeta,
  MessageRef,
  ModifyOutcome,
  OutgoingMessage,
  Page,
  PageRequest,
  Scope,
  SentMessage,
} from './types';

type SearchPage = Page<Email> & { ignored: SearchField[] };

export type MailReader = {
  profile(): Promise<AccountProfile>;
  list(scope: Scope, request: PageRequest): Promise<Page<Email>>;
  listIds(scope: Scope, request: PageRequest, signal?: AbortSignal): Promise<Page<string>>;
  messageRefs(query: string, request: PageRequest): Promise<Page<MessageRef>>;
  meta(id: string, signal?: AbortSignal): Promise<MessageMeta>;
  get(id: string): Promise<Email>;
  thread(threadId: string): Promise<Email[]>;
  search(filters: SearchFilters, request: PageRequest): Promise<SearchPage>;
  searchNative(text: string, request: PageRequest): Promise<Page<Email>>;
  attachment(ref: AttachmentRef): Promise<Uint8Array<ArrayBuffer>>;
  draftIds(messageIds: string[]): Promise<Map<string, string>>;
};

export type MailWriter = {
  modify(ids: string[], change: LabelChange): Promise<ModifyOutcome>;
  send(message: OutgoingMessage): Promise<SentMessage>;
  createDraft(message: OutgoingMessage): Promise<{ id: string }>;
  deleteDraft(id: string): Promise<void>;
};

export type LabelStore = {
  list(): Promise<LabelRef[]>;
  create(name: string): Promise<LabelRef>;
  ensure(name: string): Promise<string>;
  rename(id: string, name: string): Promise<LabelRef>;
  remove(id: string): Promise<void>;
  counts(labelId: string, signal?: AbortSignal): Promise<LabelCounts | null>;
};

export type SyncCopy = { id: string; text: string };

export type SyncStore = {
  list(): Promise<SyncCopy[]>;
  insert(text: string): Promise<string>;
  trash(ids: string[]): Promise<void>;
};

export type MailProvider = {
  id: ProviderId;
  capabilities: ProviderCapabilities;
  reader: MailReader;
  writer: MailWriter;
  labels: LabelStore;
  sync: SyncStore;
};
