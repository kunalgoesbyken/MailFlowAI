import { CATEGORY_LABEL } from '@/services/mail/system-labels';
import type { Email } from '@/types/email';
import type { TriageCategory } from './categories';
import type { TriageResult } from './schemas';

const CATEGORY_BY_GMAIL_TAB: ReadonlyMap<string, TriageCategory> = new Map([
  [CATEGORY_LABEL.promotions, 'promo'],
  [CATEGORY_LABEL.social, 'social'],
  [CATEGORY_LABEL.forums, 'social'],
]);

export const repliedThreadIds = (sent: readonly Email[]): ReadonlySet<string> => new Set(sent.map((email) => email.threadId));

const isMailingList = (email: Email): boolean => email.isBulk === true || email.hasListUnsubscribe === true;

const gmailTabCategory = (labels: readonly string[]): TriageCategory | undefined => {
  for (const label of labels) {
    const category = CATEGORY_BY_GMAIL_TAB.get(label);
    if (category) return category;
  }
  return undefined;
};

export const classifyByStructure = (email: Email, repliedThreads: ReadonlySet<string>): TriageCategory | null => {
  if (email.hasCalendarPart) return 'calendar';
  if (repliedThreads.has(email.threadId)) return null;
  const tab = gmailTabCategory(email.labels);
  if (tab) return tab;
  if (email.labels.includes(CATEGORY_LABEL.updates)) return null;
  return isMailingList(email) ? 'newsletter' : null;
};

export type StructureSplit = { ruled: TriageResult[]; needsAi: Email[] };

export const splitByStructure = (emails: readonly Email[], repliedThreads: ReadonlySet<string>): StructureSplit => {
  const split: StructureSplit = { ruled: [], needsAi: [] };
  for (const email of emails) {
    const category = classifyByStructure(email, repliedThreads);
    if (category) split.ruled.push({ id: email.id, category });
    else split.needsAi.push(email);
  }
  return split;
};
