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

export const CATEGORY_LABEL = {
  personal: 'CATEGORY_PERSONAL',
  social: 'CATEGORY_SOCIAL',
  promotions: 'CATEGORY_PROMOTIONS',
  updates: 'CATEGORY_UPDATES',
  forums: 'CATEGORY_FORUMS',
} as const;

const CATEGORY_PREFIX = 'CATEGORY_';

export const BULK_CATEGORY_LABELS: readonly string[] = [
  `${CATEGORY_PREFIX}PROMOTIONS`,
  `${CATEGORY_PREFIX}SOCIAL`,
  `${CATEGORY_PREFIX}UPDATES`,
  `${CATEGORY_PREFIX}FORUMS`,
];

const SYSTEM_LABEL_NAME: Record<SystemLabel, string> = {
  INBOX: 'Inbox',
  SENT: 'Sent',
  DRAFT: 'Drafts',
  TRASH: 'Trash',
  SPAM: 'Spam',
  STARRED: 'Starred',
  UNREAD: 'Unread',
  IMPORTANT: 'Important',
};

const humanize = (id: string): string => {
  const words = id.replace(CATEGORY_PREFIX, '').split('_').join(' ').toLowerCase();
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
};

export const systemLabelName = (id: string): string => (isSystemLabel(id) ? SYSTEM_LABEL_NAME[id] : humanize(id));
