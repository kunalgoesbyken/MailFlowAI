import { isFocusIdle } from '@/lib/focus';

const ROW_OPENER_ATTRIBUTE = 'data-row-open';

let lastOpenedId: string | null = null;

export const rowOpenerProps = (emailId: string): Record<string, string> => ({ [ROW_OPENER_ATTRIBUTE]: emailId });

export const rememberOpenedRow = (emailId: string): void => {
  lastOpenedId = emailId;
};

export const focusOpenedRow = (): void => {
  const emailId = lastOpenedId;
  lastOpenedId = null;
  if (emailId === null || !isFocusIdle()) return;
  document.querySelector<HTMLElement>(`[${ROW_OPENER_ATTRIBUTE}="${CSS.escape(emailId)}"]`)?.focus();
};
