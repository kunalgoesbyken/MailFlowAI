export const SYSTEM_LABEL = {
  inbox: 'INBOX',
  sent: 'SENT',
  draft: 'DRAFT',
  trash: 'TRASH',
  spam: 'SPAM',
  starred: 'STARRED',
  unread: 'UNREAD',
  important: 'IMPORTANT',
} as const;

export type SystemLabel = (typeof SYSTEM_LABEL)[keyof typeof SYSTEM_LABEL];

export const isSystemLabel = (value: string): value is SystemLabel => (Object.values(SYSTEM_LABEL) as string[]).includes(value);
