const BULK_PRECEDENCE = new Set(['bulk', 'list', 'junk']);
const NOT_AUTO_SUBMITTED = 'no';
const PARAMETER_SEPARATOR = ';';

type BulkHeaders = { listId?: string; precedence?: string; autoSubmitted?: string };

export const headerToken = (value = ''): string => value.split(PARAMETER_SEPARATOR)[0].trim().toLowerCase();

export const hasHeaderValue = (value?: string): boolean => Boolean(value?.trim());

export const hasBulkPrecedence = (value?: string): boolean => BULK_PRECEDENCE.has(headerToken(value));

export const isAutoSubmitted = (value?: string): boolean => {
  const token = headerToken(value);
  return token !== '' && token !== NOT_AUTO_SUBMITTED;
};

export const hasListHeaders = (listId?: string, precedence?: string): boolean => hasHeaderValue(listId) || hasBulkPrecedence(precedence);

export const hasBulkHeaders = ({ listId, precedence, autoSubmitted }: BulkHeaders): boolean =>
  isAutoSubmitted(autoSubmitted) || hasListHeaders(listId, precedence);
