export interface EmailAddress {
  name?: string;
  email: string;
}

export interface Email {
  id: string;
  threadId: string;
  messageId?: string;
  references?: string;
  snippet: string;
  subject: string;
  from: EmailAddress;
  to: EmailAddress[];
  date: Date;
  body: string;
  bodyIsHtml?: boolean;
  htmlBody?: string;
  attachments?: EmailAttachment[];
  isUnread: boolean;
  labels: string[];
  hasListUnsubscribe?: boolean;
  cc?: EmailAddress[];
  bcc?: EmailAddress[];
}

export interface EmailAttachment {
  messageId: string;
  partId: string;
  attachmentId?: string;
  inlineData?: string;
  filename: string;
  mimeType: string;
  size: number;
  isInline: boolean;
}

export interface FilterState {
  query?: string;
  sender?: string;
  dateFrom?: Date;
  dateTo?: Date;
  isUnread?: boolean;
}

export type ViewType =
  | 'inbox'
  | 'sent'
  | 'compose'
  | 'detail'
  | 'drafts'
  | 'cleanup'
  | 'waiting'
  | 'snoozed'
  | 'insights'
  | 'automations';

export interface UserProfile {
  emailAddress: string;
  name?: string;
  picture?: string;
}

export interface GmailMessage {
  id: string;
  threadId: string;
  snippet?: string;
  payload?: GmailMessagePayload;
  internalDate?: string;
  labelIds?: string[];
}

export interface GmailMessagePayload {
  partId?: string;
  filename?: string;
  headers?: GmailHeader[];
  body?: GmailMessageBody;
  parts?: GmailMessagePayload[];
  mimeType?: string;
}

export interface GmailHeader {
  name: string;
  value: string;
}

export interface GmailMessageBody {
  attachmentId?: string;
  data?: string;
  size?: number;
}

export type Folder = 'inbox' | 'sent';

export type PaginationStatus = 'idle' | 'loading' | 'error' | 'success';

export interface FolderPaginationState {
  nextPageToken: string | null;
  status: PaginationStatus;
  lastLoadedAt: number | null;
}

export type PaginationState = Record<Folder, FolderPaginationState>;

export type SortOrder = 'newest' | 'oldest' | 'sender-asc' | 'subject-asc';

export interface ComposeDraft {
  to: string;
  subject: string;
  body: string;
  cc: string;
  bcc: string;
  isAIComposed: boolean;
}
