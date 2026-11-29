import type { SystemLabel } from './system-labels';

export type Scope = { kind: 'system'; label: SystemLabel } | { kind: 'label'; id: string } | { kind: 'all' };

export type PageRequest = { limit: number; cursor?: string };

export type Page<Item> = { items: Item[]; cursor: string | null };

export type MessageRef = { id: string; threadId: string };

export type AccountProfile = { emailAddress: string; total?: number };

export type MessageMeta = {
  id: string;
  threadId: string;
  labels: string[];
  from: string;
  to: string;
  cc: string;
  subject: string;
  snippet: string;
  dateMs: number;
  listUnsubscribe?: string;
  listUnsubscribePost?: string;
  listId?: string;
  inReplyTo?: string;
  references?: string;
  autoSubmitted?: string;
  precedence?: string;
};

export type AttachmentRef = { messageId: string; attachmentId: string };

export type OutgoingAttachment = { filename: string; mimeType: string; data: Blob };

export type OutgoingMessage = {
  to: string[];
  subject: string;
  body: string;
  cc?: string[];
  bcc?: string[];
  threadId?: string;
  inReplyTo?: string;
  references?: string;
  attachments?: OutgoingAttachment[];
};

export type SentMessage = { id: string; threadId: string };

export type LabelChange = { add: string[]; remove: string[] };

export type ModifyOutcome = { done: string[]; failed: string[]; moved: Map<string, string> };

export type LabelRef = { id: string; name: string; system: boolean };

export type LabelCounts = { total: number; unread: number };
