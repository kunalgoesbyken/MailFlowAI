const BULK_PRECEDENCE = new Set(['bulk', 'list', 'junk']);
const PARAMETER_SEPARATOR = ';';

export const headerToken = (value = ''): string => value.split(PARAMETER_SEPARATOR)[0].trim().toLowerCase();

export const hasHeaderValue = (value?: string): boolean => Boolean(value?.trim());

export const hasBulkPrecedence = (value?: string): boolean => BULK_PRECEDENCE.has(headerToken(value));
