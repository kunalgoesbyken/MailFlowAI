const NO_FILTERS = {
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

export const searchTranslation = (filters: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => ({
  ...extra,
  filters: { ...NO_FILTERS, ...filters },
});
