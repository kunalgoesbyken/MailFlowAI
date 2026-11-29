import { isFocusIdle } from '@/lib/focus';

const ROW_OPENER_ATTRIBUTE = 'data-row-open';

let lastOpenedId: string | null = null;

export const rowOpenerProps = (emailId: string): Record<string, string> => ({ [ROW_OPENER_ATTRIBUTE]: emailId });

export const rememberOpenedRow = (emailId: string): void => {
  lastOpenedId = emailId;
};

export const takeOpenedRowId = (): string | null => {
  const emailId = lastOpenedId;
  lastOpenedId = null;
  return emailId !== null && isFocusIdle() ? emailId : null;
};

export const focusRowOpener = (emailId: string): void => {
  document.querySelector<HTMLElement>(`[${ROW_OPENER_ATTRIBUTE}="${CSS.escape(emailId)}"]`)?.focus();
};
