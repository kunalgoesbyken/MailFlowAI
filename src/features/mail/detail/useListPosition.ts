import { useVisibleEmails } from '../list/useVisibleEmails';
import { selectEmail } from '../select';

type ListPosition = {
  position: number;
  total: number;
  goToPrevious: (() => void) | null;
  goToNext: (() => void) | null;
};

export function useListPosition(emailId: string): ListPosition | null {
  const emails = useVisibleEmails();
  const index = emails.findIndex((email) => email.id === emailId);
  if (index === -1) return null;

  const goTo = (offset: number) => (): void => void selectEmail(emails[index + offset]);

  return {
    position: index + 1,
    total: emails.length,
    goToPrevious: index > 0 ? goTo(-1) : null,
    goToNext: index < emails.length - 1 ? goTo(1) : null,
  };
}
