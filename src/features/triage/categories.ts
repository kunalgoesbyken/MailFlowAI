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
    description: 'A person asks the recipient something or expects an answer or action. Cold outreach is promo, even with a question.',
  },
  fyi: {
    labelName: 'FYI',
    tabName: 'FYI',
    badgeName: 'FYI',
    description: 'Automated or informational notices that need no response: alerts, status updates, confirmations, thread-closing replies.',
  },
  newsletter: {
    labelName: 'Newsletter',
    tabName: 'Newsletters',
    badgeName: 'Newsletter',
    description: 'Subscribed editorial content and digests meant to be read.',
  },
  receipt: {
    labelName: 'Receipt',
    tabName: 'Receipts',
    badgeName: 'Receipt',
    description: 'Orders, invoices, payments, shipping and billing notices.',
  },
  promo: {
    labelName: 'Promo',
    tabName: 'Promo',
    badgeName: 'Promo',
    description: 'Marketing, offers, product announcements and cold outreach.',
  },
  social: {
    labelName: 'Social',
    tabName: 'Social',
    badgeName: 'Social',
    description: 'Notifications from social networks, communities and collaboration tools.',
  },
  calendar: {
    labelName: 'Calendar',
    tabName: 'Calendar',
    badgeName: 'Calendar',
    description: 'Invitations, event updates, reminders and scheduling.',
  },
};

export const LABEL_PREFIX = 'MailFlow/';

const categoryNames = TRIAGE_CATEGORIES.map((category) => TRIAGE_META[category].labelName);

export const CATEGORY_NAME_LIST = `${categoryNames.slice(0, -1).join(', ')} or ${categoryNames[categoryNames.length - 1]}`;

export const TRIAGE_LIMITS = {
  maxBatch: 25,
  maxRunEmails: 500,
  maxDigestEmails: 40,
  digestWaiting: 15,
  maxIdChars: 128,
  maxRuledPerStep: 200,
  maxFromChars: 80,
  maxSubjectChars: 120,
  maxSnippetChars: 120,
  maxOverviewChars: 600,
  maxNoteChars: 200,
} as const;

export const TRIAGE_RUN_BATCHES = Math.ceil(TRIAGE_LIMITS.maxRunEmails / TRIAGE_LIMITS.maxBatch);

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

