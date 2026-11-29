import { foldText } from '@/lib/text-fold';
import type { SearchCompilation } from '../search/compilation';
import { SEARCH_LIMITS, type SearchField, type SearchFilters } from '../search/filters';

const ANY = 'any';
const QUOTE = '"';
const LABEL_SEPARATORS = new Set([' ', '/']);
const LABEL_JOINER = '-';
const LABEL_STRIPPED = new Set(['"', '(', ')', '{', '}']);

type QueryPart = { field: SearchField; text: string };

const quote = (value: string): string => `${QUOTE}${value}${QUOTE}`;

const hyphenatedLabel = (name: string): string =>
  Array.from(foldText(name))
    .filter((char) => !LABEL_STRIPPED.has(char))
    .map((char) => (LABEL_SEPARATORS.has(char) ? LABEL_JOINER : char))
    .join('');

const labelOperand = (name: string): string => (name.includes(QUOTE) ? hyphenatedLabel(name) : quote(name));

const toGmailDate = (value: string): string => value.split('-').join('/');

const toParts = (filters: SearchFilters): QueryPart[] => {
  const parts: QueryPart[] = [];
  const add = (field: SearchField, operator: string, values: string[]): void =>
    values.forEach((value) => parts.push({ field, text: `${operator}${quote(value)}` }));

  add('from', 'from:', filters.from);
  add('to', 'to:', filters.to);
  add('subject', 'subject:', filters.subject);
  filters.labels
    .map(labelOperand)
    .filter(Boolean)
    .forEach((operand) => parts.push({ field: 'labels', text: `label:${operand}` }));
  add('words', '', filters.words);
  add('excludeWords', '-', filters.excludeWords);
  if (filters.hasAttachment || filters.fileType) {
    parts.push({ field: filters.hasAttachment ? 'hasAttachment' : 'fileType', text: 'has:attachment' });
  }
  if (filters.fileType) parts.push({ field: 'fileType', text: `filename:${filters.fileType}` });
  if (filters.after) parts.push({ field: 'after', text: `after:${toGmailDate(filters.after)}` });
  if (filters.before) parts.push({ field: 'before', text: `before:${toGmailDate(filters.before)}` });
  filters.status.forEach((status) => parts.push({ field: 'status', text: `is:${status}` }));
  if (filters.folder !== ANY) parts.push({ field: 'folder', text: `in:${filters.folder}` });
  if (filters.category !== ANY) parts.push({ field: 'category', text: `category:${filters.category}` });
  if (filters.largerThanMb > 0) parts.push({ field: 'largerThanMb', text: `larger:${filters.largerThanMb}M` });
  return parts;
};

const countFitting = (parts: QueryPart[]): number => {
  let length = 0;
  let count = 0;
  for (const part of parts) {
    const next = length + (count ? 1 : 0) + part.text.length;
    if (next > SEARCH_LIMITS.maxQueryChars) break;
    length = next;
    count += 1;
  }
  return count;
};

export const compileGmail = (filters: SearchFilters): SearchCompilation<string> => {
  const parts = toParts(filters);
  const fitting = countFitting(parts);
  return {
    query: parts
      .slice(0, fitting)
      .map((part) => part.text)
      .join(' '),
    ignored: [...new Set(parts.slice(fitting).map((part) => part.field))],
  };
};
