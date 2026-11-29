export const TRIAGE_CATEGORIES = [
  'needs-reply',
  'fyi',
  'newsletter',
  'receipt',
  'promo',
  'social',
  'calendar',
] as const;

export type TriageCategory = (typeof TRIAGE_CATEGORIES)[number];

type CategoryMeta = {
  labelName: string;
  tabName: string;
  badgeName: string;
  description: string;
};

export const TRIAGE_META: Record<TriageCategory, CategoryMeta> = {
  'needs-reply': {
    labelName: 'Needs reply',
    tabName: 'Needs reply',
    badgeName: 'Reply',
    description: 'A real person asks the recipient a question or expects an answer or action from them. Cold outreach is promo, even when it asks a question.',
  },
  fyi: {
    labelName: 'FYI',
    tabName: 'FYI',
    badgeName: 'FYI',
    description: 'Informational or automated notices that need no response: alerts, status updates, confirmations, replies that close a thread.',
  },
  newsletter: {
    labelName: 'Newsletter',
    tabName: 'Newsletters',
    badgeName: 'Newsletter',
    description: 'Subscribed editorial content, digests and bulk mailings meant to be read.',
  },
  receipt: {
    labelName: 'Receipt',
    tabName: 'Receipts',
    badgeName: 'Receipt',
    description: 'Orders, invoices, payment confirmations, shipping and billing notices.',
  },
  promo: {
    labelName: 'Promo',
    tabName: 'Promo',
    badgeName: 'Promo',
    description: 'Marketing, sales, offers, product announcements and cold outreach.',
  },
  social: {
    labelName: 'Social',
    tabName: 'Social',
    badgeName: 'Social',
    description: 'Notifications from social networks, community platforms and collaboration tools about people or activity.',
  },
  calendar: {
    labelName: 'Calendar',
    tabName: 'Calendar',
    badgeName: 'Calendar',
    description: 'Meeting invitations, event updates, reminders and scheduling messages.',
  },
};

export const LABEL_PREFIX = 'MailFlow/';

const categoryNames = TRIAGE_CATEGORIES.map((category) => TRIAGE_META[category].labelName);

export const CATEGORY_NAME_LIST = `${categoryNames.slice(0, -1).join(', ')} or ${categoryNames[categoryNames.length - 1]}`;

export const TRIAGE_LIMITS = {
  maxBatch: 25,
  maxDigestEmails: 40,
  digestWaiting: 15,
  maxIdChars: 128,
  maxFromChars: 120,
  maxSubjectChars: 200,
  maxSnippetChars: 240,
  maxOverviewChars: 600,
  maxNoteChars: 200,
} as const;

export const isTriageCategory = (value: unknown): value is TriageCategory =>
  typeof value === 'string' && (TRIAGE_CATEGORIES as readonly string[]).includes(value);

export const labelNameFor = (category: TriageCategory): string =>
  `${LABEL_PREFIX}${TRIAGE_META[category].labelName}`;

export const categoryFromLabelName = (name: string): TriageCategory | null =>
  TRIAGE_CATEGORIES.find((category) => labelNameFor(category) === name) ?? null;

export type TriageEmailInput = {
  id: string;
  from: string;
  subject: string;
  snippet: string;
};

export type DigestEmailInput = TriageEmailInput & {
  category: TriageCategory | null;
  isNew: boolean;
};

export type TriageResult = { id: string; category: TriageCategory };

export type TriageResponse = { results: TriageResult[] };

export type DigestResponse = {
  overview: string;
  needsReply: { id: string; action: string }[];
  highlights: { id: string; summary: string }[];
};
