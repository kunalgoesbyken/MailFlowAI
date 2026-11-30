import { clean } from '@/lib/prompt';
import { senderWithAddress } from '@/lib/sender';
import type { Email } from '@/types/email';
import { TRIAGE_LIMITS, type DigestEmailInput, type TriageCategory, type TriageEmailInput } from './categories';
import type { LabelIndex } from './label-service';
import type { TriageTab } from './store';

export const categoryOf = (labels: readonly string[], index: LabelIndex): TriageCategory | null => {
  for (const label of labels) {
    const category = index.get(label);
    if (category) return category;
  }
  return null;
};

export const selectCandidates = (
  emails: readonly Email[],
  index: LabelIndex,
  attempted: ReadonlySet<string>
): Email[] => emails.filter((email) => !attempted.has(email.id) && categoryOf(email.labels, index) === null);

export const countByCategory = (
  emails: readonly Email[],
  index: LabelIndex
): Map<TriageCategory, number> => {
  const counts = new Map<TriageCategory, number>();
  for (const email of emails) {
    const category = categoryOf(email.labels, index);
    if (category) counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  return counts;
};

export const filterByTab = (emails: Email[], tab: TriageTab, index: LabelIndex): Email[] =>
  tab === 'all' ? emails : emails.filter((email) => categoryOf(email.labels, index) === tab);

export const toTriageInput = (email: Email): TriageEmailInput => ({
  id: email.id,
  from: clean(senderWithAddress(email.from), TRIAGE_LIMITS.maxFromChars),
  subject: clean(email.subject, TRIAGE_LIMITS.maxSubjectChars),
  snippet: clean(email.snippet, TRIAGE_LIMITS.maxSnippetChars),
});

export const buildDigestInput = (
  emails: readonly Email[],
  index: LabelIndex,
  since: number
): DigestEmailInput[] => {
  const dated = [...emails].sort((a, b) => b.date.getTime() - a.date.getTime());
  const isNew = (email: Email): boolean => email.date.getTime() > since;
  const waiting = dated.filter((email) => categoryOf(email.labels, index) === 'needs-reply').slice(0, TRIAGE_LIMITS.digestWaiting);
  const waitingIds = new Set(waiting.map((email) => email.id));
  const fresh = dated.filter((email) => isNew(email) && !waitingIds.has(email.id));

  return [...waiting, ...fresh].slice(0, TRIAGE_LIMITS.maxDigestEmails).map((email) => ({
    ...toTriageInput(email),
    category: categoryOf(email.labels, index),
    isNew: isNew(email),
  }));
};
