import { z } from 'zod';
import { foldText } from '@/lib/text-fold';

export const SEARCH_LIMITS = {
  maxTextChars: 300,
  maxTermChars: 100,
  maxTermsPerField: 8,
  maxLabels: 200,
  maxLabelChars: 225,
  maxFileTypeChars: 10,
  maxSizeMb: 50,
  maxQueryChars: 1500,
} as const;

const FOLDERS = ['any', 'inbox', 'sent', 'drafts', 'trash', 'spam', 'anywhere'] as const;
const CATEGORIES = ['any', 'primary', 'social', 'promotions', 'updates', 'forums'] as const;
const STATUSES = ['unread', 'read', 'starred', 'important'] as const;

const QUOTE = '"';

const terms = (description: string) => z.array(z.string()).describe(description);

export const searchFiltersShape = z.object({
  words: terms('Words or exact phrases the message must contain anywhere. Empty if none.'),
  excludeWords: terms('Words the message must not contain. Empty if none.'),
  from: terms('Sender names, email addresses or domains such as acme.com. Empty if any sender.'),
  to: terms('Recipient names, email addresses or domains. Empty if any recipient.'),
  subject: terms('Words that must appear in the subject line. Empty if none.'),
  labels: terms('Label names copied exactly from the <labels> list. Empty if none.'),
  hasAttachment: z.boolean().describe('True only when the person asks for messages with attachments or files.'),
  fileType: z.string().describe('Attachment file extension without the dot, for example pdf. Empty if none.'),
  after: z.string().describe('Start date as YYYY-MM-DD, inclusive. Empty if none.'),
  before: z.string().describe('End date as YYYY-MM-DD, exclusive (the day after the last day wanted). Empty if none.'),
  status: z.array(z.enum(STATUSES)).describe('Read, unread, starred or important filters. Empty if none.'),
  folder: z.enum(FOLDERS).describe('Where to look. "any" means the normal mailbox without spam and trash.'),
  category: z.enum(CATEGORIES).describe('Inbox category such as promotions or social. "any" if not mentioned.'),
  largerThanMb: z.number().describe('Minimum message size in megabytes. 0 if not mentioned.'),
});

export type SearchFilters = z.infer<typeof searchFiltersShape>;

export type SearchField = keyof SearchFilters;

export const SEARCH_FIELDS = Object.keys(searchFiltersShape.shape) as SearchField[];

export type SearchTranslation = { filters: SearchFilters };

const isoDate = z.string().date();

const INVISIBLE = /[\p{Cc}\p{Cf}]/u;

const collapse = (value: string, max: number): string =>
  Array.from(value)
    .map((char) => (INVISIBLE.test(char) ? ' ' : char))
    .filter((char) => char !== QUOTE)
    .join('')
    .split(/\s+/)
    .filter(Boolean)
    .join(' ')
    .slice(0, max)
    .trim();

const cleanTerms = (values: string[]): string[] => {
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const value of values) {
    const term = collapse(value, SEARCH_LIMITS.maxTermChars);
    const key = foldText(term);
    if (!term || seen.has(key)) continue;
    seen.add(key);
    kept.push(term);
    if (kept.length === SEARCH_LIMITS.maxTermsPerField) break;
  }
  return kept;
};

const isAlphanumeric = (value: string): boolean =>
  Array.from(value).every((char) => (char >= 'a' && char <= 'z') || (char >= '0' && char <= '9'));

const cleanFileType = (value: string): string => {
  const trimmed = value.trim().toLowerCase();
  const type = trimmed.startsWith('.') ? trimmed.slice(1) : trimmed;
  return type.length <= SEARCH_LIMITS.maxFileTypeChars && isAlphanumeric(type) ? type : '';
};

const cleanDate = (value: string): string => (isoDate.safeParse(value.trim()).success ? value.trim() : '');

const matchLabels = (values: string[], known: readonly string[]): string[] => {
  const byKey = new Map(known.map((name) => [foldText(name), name]));
  const kept = new Set<string>();
  for (const value of values) {
    const name = byKey.get(foldText(value.trim()));
    if (name) kept.add(name);
  }
  return [...kept].slice(0, SEARCH_LIMITS.maxTermsPerField);
};

export const normalizeFilters = (raw: SearchFilters, knownLabels: readonly string[]): SearchFilters => {
  const after = cleanDate(raw.after);
  const before = cleanDate(raw.before);
  const size = Number.isFinite(raw.largerThanMb) ? Math.floor(raw.largerThanMb) : 0;
  return {
    words: cleanTerms(raw.words),
    excludeWords: cleanTerms(raw.excludeWords),
    from: cleanTerms(raw.from),
    to: cleanTerms(raw.to),
    subject: cleanTerms(raw.subject),
    labels: matchLabels(raw.labels, knownLabels),
    hasAttachment: raw.hasAttachment === true,
    fileType: cleanFileType(raw.fileType),
    after,
    before: after && before && before <= after ? '' : before,
    status: [...new Set(raw.status)].filter((status) => !(status === 'read' && raw.status.includes('unread'))),
    folder: raw.folder,
    category: raw.category,
    largerThanMb: Math.min(Math.max(size, 0), SEARCH_LIMITS.maxSizeMb),
  };
};
