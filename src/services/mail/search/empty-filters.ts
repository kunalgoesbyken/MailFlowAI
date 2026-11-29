import { SEARCH_FIELDS, type SearchField, type SearchFilters } from './filters';

const ANY = 'any';

export const EMPTY_FILTERS: SearchFilters = {
  words: [],
  excludeWords: [],
  from: [],
  to: [],
  subject: [],
  labels: [],
  hasAttachment: false,
  fileType: '',
  after: '',
  before: '',
  status: [],
  folder: ANY,
  category: ANY,
  largerThanMb: 0,
};

export const isFieldSet = (filters: SearchFilters, field: SearchField): boolean => {
  const value = filters[field];
  return Array.isArray(value) ? value.length > 0 : Boolean(value) && value !== ANY;
};

export const hasFilters = (filters: SearchFilters): boolean => SEARCH_FIELDS.some((field) => isFieldSet(filters, field));
