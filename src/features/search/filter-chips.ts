import { SEARCH_FIELDS, type SearchField, type SearchFilters } from '@/services/mail/search/filters';
import { isFieldSet } from '@/services/mail/search/empty-filters';

const FIELD_LABEL: Record<SearchField, string> = {
  words: 'Words',
  excludeWords: 'Without',
  from: 'From',
  to: 'To',
  subject: 'Subject',
  labels: 'Label',
  hasAttachment: 'Has attachment',
  fileType: 'File type',
  after: 'After',
  before: 'Before',
  status: 'Status',
  folder: 'Folder',
  category: 'Category',
  largerThanMb: 'Larger than',
};

export type FilterChip = { field: SearchField; text: string };

const valueText = (field: SearchField, value: SearchFilters[SearchField]): string => {
  if (Array.isArray(value)) return `${FIELD_LABEL[field]}: ${value.join(', ')}`;
  if (typeof value === 'boolean') return FIELD_LABEL[field];
  return `${FIELD_LABEL[field]}: ${field === 'largerThanMb' ? `${value} MB` : value}`;
};

export const toFilterChips = (filters: SearchFilters): FilterChip[] =>
  SEARCH_FIELDS.filter((field) => isFieldSet(filters, field)).map((field) => ({
    field,
    text: valueText(field, filters[field]),
  }));

export const notAppliedText = (ignored: SearchField[]): string =>
  `Not applied: ${ignored.map((field) => FIELD_LABEL[field]).join(', ')}`;
