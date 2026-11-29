type BulkHeaders = { listId?: string; precedence?: string; autoSubmitted?: string };

const NOT_AUTO_SUBMITTED = 'no';
const BULK_PRECEDENCE = new Set(['bulk', 'list', 'junk']);
const PARAMETER_SEPARATOR = ';';

const headerToken = (value = ''): string => value.split(PARAMETER_SEPARATOR)[0].trim().toLowerCase();

export const hasBulkHeaders = ({ listId, precedence, autoSubmitted }: BulkHeaders): boolean => {
  const autoSubmittedToken = headerToken(autoSubmitted);
  return (
    (autoSubmittedToken !== '' && autoSubmittedToken !== NOT_AUTO_SUBMITTED) ||
    BULK_PRECEDENCE.has(headerToken(precedence)) ||
    Boolean(listId?.trim())
  );
};
