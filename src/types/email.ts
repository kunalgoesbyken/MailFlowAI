import type { ProviderId } from '@/services/mail/provider-id';

export type EmailAddress = {
  name?: string;
  email: string;
};

export type Email = {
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
  isBulk?: boolean;
  hasCalendarPart?: boolean;
  isReply?: boolean;
  isAutoSubmitted?: boolean;
  cc?: EmailAddress[];
  bcc?: EmailAddress[];
};

export type ReplyTarget = Pick<Email, 'threadId' | 'messageId' | 'references'>;

export type EmailAttachment = {
  messageId: string;
  partId: string;
  attachmentId?: string;
  inlineData?: string;
  filename: string;
  mimeType: string;
  size: number;
  contentId?: string;
};

export type FilterState = {
  query?: string;
  sender?: string;
  dateFrom?: Date;
  dateTo?: Date;
  isUnread?: boolean;
};

export const FOLDERS = ['inbox', 'starred', 'sent', 'drafts', 'important', 'all', 'spam', 'trash'] as const;

export type Folder = (typeof FOLDERS)[number];

export const VIEWS = [
  'inbox',
  'starred',
  'snoozed',
  'sent',
  'drafts',
  'important',
  'all',
  'spam',
  'trash',
  'waiting',
  'cleanup',
  'insights',
  'automations',
] as const;

export type ViewType = (typeof VIEWS)[number];

export const mapFolders = <Value>(make: (folder: Folder) => Value): Record<Folder, Value> =>
  Object.fromEntries(FOLDERS.map((folder) => [folder, make(folder)])) as Record<Folder, Value>;

export const isFolder = (view: ViewType): view is Folder => (FOLDERS as readonly string[]).includes(view);

export type UserProfile = {
  emailAddress: string;
  name?: string;
  picture?: string;
  provider?: ProviderId;
};

export type GmailMessage = {
  id: string;
  threadId: string;
  snippet?: string;
  payload?: GmailMessagePayload;
  internalDate?: string;
  labelIds?: string[];
};

export type GmailMessagePayload = {
  partId?: string;
  filename?: string;
  headers?: GmailHeader[];
  body?: GmailMessageBody;
  parts?: GmailMessagePayload[];
  mimeType?: string;
};

export type GmailHeader = {
  name: string;
  value: string;
};

type GmailMessageBody = {
  attachmentId?: string;
  data?: string;
  size?: number;
};

export type PaginationStatus = 'idle' | 'loading' | 'error' | 'success';

export type FolderPaginationState = {
  status: PaginationStatus;
  nextPageToken: string | null;
  lastLoadedAt: number | null;
};

export type FolderPage = {
  emails: Email[];
  nextPageToken: string | null;
};

export type SortOrder = 'newest' | 'oldest' | 'sender-asc' | 'subject-asc';
