import type { Email, FilterState, SortOrder } from '@/types/email';
import { isWithinRange } from '@/lib/utils';

const COMBINING_MARKS = /\p{M}/gu;

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

export const foldForSearch = (text: string): string => text.normalize('NFKD').replace(COMBINING_MARKS, '').toLocaleLowerCase();

const includesFolded = (needle: string, ...haystacks: (string | undefined)[]): boolean =>
  haystacks.some((value) => !!value && foldForSearch(value).includes(needle));

const senderLabel = (email: Email): string => email.from.name || email.from.email;

const timeOf = (email: Email): number => new Date(email.date).getTime();

export const filterEmails = (emails: Email[], filters: FilterState): Email[] => {
  const query = filters.query ? foldForSearch(filters.query) : null;
  const sender = filters.sender ? foldForSearch(filters.sender) : null;
  const hasDateRange = !!(filters.dateFrom || filters.dateTo);

  return emails.filter((email) => {
    if (query && !includesFolded(query, email.subject, email.body, email.from.email, email.from.name)) return false;
    if (sender && !includesFolded(sender, email.from.email, email.from.name)) return false;
    if (filters.isUnread !== undefined && email.isUnread !== filters.isUnread) return false;
    return !hasDateRange || isWithinRange(email.date, filters.dateFrom, filters.dateTo);
  });
};

const COMPARATORS: Record<SortOrder, (a: Email, b: Email) => number> = {
  newest: (a, b) => timeOf(b) - timeOf(a),
  oldest: (a, b) => timeOf(a) - timeOf(b),
  'sender-asc': (a, b) => collator.compare(senderLabel(a), senderLabel(b)),
  'subject-asc': (a, b) => collator.compare(a.subject, b.subject),
};

export const sortEmails = (emails: Email[], order: SortOrder): Email[] => [...emails].sort(COMPARATORS[order]);
