import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useMemo } from 'react';
import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { aiHeaders } from '@/lib/ai-client';
import { truncateText } from '@/lib/prompt';
import { useCurrentFilters } from '@/features/mail/list/useVisibleEmails';
import { runAppTools } from './app-tools';
import { chatFetch } from './chat-errors';
import { CHAT_LIMITS } from './limits';

const toContextEmail = (email: Email) => ({
  id: email.id,
  subject: truncateText(email.subject, CHAT_LIMITS.lineChars),
  from: email.from,
  date: email.date instanceof Date ? email.date.toISOString() : email.date,
  isUnread: email.isUnread,
  snippet: truncateText(email.snippet ?? '', CHAT_LIMITS.lineChars),
});

export function useAIChat() {
  const currentView = useAppStore((state) => state.currentView);
  const selectedEmailId = useAppStore((state) => state.selectedEmailId);
  const emails = useAppStore((state) => state.emails);
  const userEmail = useAppStore((state) => state.user?.emailAddress);
  const composeOpen = useAppStore((state) => state.compose !== null);
  const filters = useCurrentFilters();

  const context = useMemo(
    () => ({
      currentView,
      selectedEmailId,
      filters,
      userEmail,
      emailCount: { inbox: emails.inbox.length, sent: emails.sent.length },
      recentEmails: [...emails.inbox, ...emails.sent].slice(0, CHAT_LIMITS.maxRecentEmails).map(toContextEmail),
      composeOpen,
    }),
    [currentView, selectedEmailId, filters, userEmail, emails.inbox, emails.sent, composeOpen]
  );

  const chat = useChat({
    transport: new DefaultChatTransport({ api: '/api/chat', headers: aiHeaders, fetch: chatFetch }),
    onFinish: ({ message }) => runAppTools(message),
  });

  const sendMessage = (text: string) => chat.sendMessage({ text }, { body: { context } });

  return { ...chat, sendMessage };
}
