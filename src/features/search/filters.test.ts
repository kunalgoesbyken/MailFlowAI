import { describe, expect, it } from 'vitest';
import { normalizeFilters, toGmailQuery, type SearchFilters } from './filters';

const empty: SearchFilters = {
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
  folder: 'any',
  category: 'any',
  largerThanMb: 0,
};

const query = (overrides: Partial<SearchFilters>): string => toGmailQuery({ ...empty, ...overrides });

describe('label operands', () => {
  it.each([
    ['Work', 'label:"Work"'],
    ['Project X', 'label:"Project X"'],
    ['Clients/Acme', 'label:"Clients/Acme"'],
    ['to-do', 'label:"to-do"'],
    ['Café', 'label:"Café"'],
    ['日本/東京', 'label:"日本/東京"'],
    ['עבודה', 'label:"עבודה"'],
    ['Clients (old)', 'label:"Clients (old)"'],
  ])('quotes %s so Gmail reads the exact name', (name, expected) => {
    expect(query({ labels: [name] })).toBe(expected);
  });

  it('falls back to the hyphenated form when the name itself contains a quote', () => {
    expect(query({ labels: ['The "Big" Deal'] })).toBe('label:the-big-deal');
  });
});

describe('normalizeFilters', () => {
  it('keeps the known spelling of a label matched without regard to case or width', () => {
    const filters = normalizeFilters({ ...empty, labels: ['café', 'ＷＯＲＫ', 'missing'] }, ['Café', 'Work']);
    expect(filters.labels).toStrictEqual(['Café', 'Work']);
  });

  it('drops repeated terms that differ only in case', () => {
    expect(normalizeFilters({ ...empty, words: ['Été', 'été', 'ÉTÉ'] }, []).words).toStrictEqual(['Été']);
  });

  it('treats prototype names as ordinary labels', () => {
    expect(normalizeFilters({ ...empty, labels: ['__proto__', 'constructor'] }, ['constructor']).labels).toStrictEqual([
      'constructor',
    ]);
  });
});
