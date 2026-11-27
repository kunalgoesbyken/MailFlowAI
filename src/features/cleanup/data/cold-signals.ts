export const SALES_PHRASES = [
  'quick question',
  'quick call',
  'quick chat',
  'just following up',
  'following up on my',
  'circling back',
  'touching base',
  'reaching out',
  'i came across',
  'i noticed your',
  'book a call',
  'schedule a call',
  'schedule a demo',
  'book a demo',
  'free trial',
  'free audit',
  'free consultation',
  '15 minutes',
  '15-minute',
  '10 minutes',
  'partnership opportunity',
  'collaboration opportunity',
  'increase your revenue',
  'grow your business',
  'boost your',
  'lead generation',
  'appointment setting',
  'qualified leads',
  'did you get my last',
  'are you the right person',
  'who handles',
  'limited time offer',
  'exclusive offer',
  'outsourcing',
  'guest post',
  'backlinks',
  'seo services',
];

export const FAKE_REPLY_PREFIXES = ['re:', 'fwd:', 'fw:'];

export const AUTOMATED_LOCAL_PARTS = [
  'noreply',
  'no-reply',
  'donotreply',
  'do-not-reply',
  'notifications',
  'notification',
  'mailer-daemon',
  'postmaster',
  'receipts',
  'billing',
  'alerts',
];

export const AUTOMATED_CATEGORY_LABELS = ['CATEGORY_UPDATES', 'CATEGORY_FORUMS', 'CATEGORY_SOCIAL'];

export type ColdSignalId =
  | 'firstTimeSender'
  | 'noUnsubscribeHeader'
  | 'salesPhrase'
  | 'fakeReply'
  | 'automatedSender'
  | 'automatedCategory';

export const COLD_SIGNALS: Record<ColdSignalId, { weight: number; label: string }> = {
  firstTimeSender: { weight: 2, label: 'First time sender' },
  noUnsubscribeHeader: { weight: 1, label: 'No unsubscribe option' },
  salesPhrase: { weight: 1, label: 'Sales wording' },
  fakeReply: { weight: 2, label: 'Fake reply or forward' },
  automatedSender: { weight: -3, label: 'Automated sender address' },
  automatedCategory: { weight: -2, label: 'Gmail marks it as an update' },
};

export const MAX_SALES_PHRASE_HITS = 3;
export const COLD_THRESHOLD = 5;
export const BORDERLINE_THRESHOLD = 3;
