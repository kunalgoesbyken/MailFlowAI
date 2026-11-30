import { useMemo } from 'react';
import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { truncateText } from '@/lib/prompt';
import { localIsoDate } from '@/lib/local-date';
import { useCurrentFilters } from '@/features/mail/list/useVisibleEmails';
import { CHAT_LIMITS } from './limits';

const toContextEmail = (email: Email) => ({
  id: email.id,
  subject: truncateText(email.subject, CHAT_LIMITS.lineChars),
  from: email.from,
  date: email.date instanceof Date ? email.date.toISOString() : email.date,
  isUnread: email.isUnread,
  snippet: truncateText(email.snippet ?? '', CHAT_LIMITS.lineChars),
});

export const useAssistantContext = () => {
  const currentView = useAppStore((state) => state.currentView);
  const selectedEmailId = useAppStore((state) => state.selectedEmailId);
  const emails = useAppStore((state) => state.emails);
  const userEmail = useAppStore((state) => state.user?.emailAddress);
  const composeOpen = useAppStore((state) => state.compose !== null);
  const filters = useCurrentFilters();

  return useMemo(
    () => ({
      currentView,
      selectedEmailId,
      filters,
      userEmail,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      today: localIsoDate(),
      emailCount: { inbox: emails.inbox.length, sent: emails.sent.length },
      recentEmails: [...emails.inbox, ...emails.sent].slice(0, CHAT_LIMITS.maxRecentEmails).map(toContextEmail),
      composeOpen,
    }),
    [currentView, selectedEmailId, filters, userEmail, emails.inbox, emails.sent, composeOpen]
  );
};
