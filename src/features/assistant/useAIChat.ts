import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, isToolUIPart, type UIDataTypes, type UIMessage } from 'ai';
import { useMemo } from 'react';
import { useAppStore } from '@/store';
import type { ChatUITools } from '@/lib/chat-tools';
import { aiHeaders } from '@/lib/ai-client';
import { useCurrentFilters } from '@/features/mail/list/useVisibleEmails';
import { chatFetch } from './chat-errors';

type ChatUIMessage = UIMessage<unknown, UIDataTypes, ChatUITools>;

export function useAIChat() {
  const currentView = useAppStore((state) => state.currentView);
  const selectedEmailId = useAppStore((state) => state.selectedEmailId);
  const emails = useAppStore((state) => state.emails);
  const userEmail = useAppStore((state) => state.user?.emailAddress);
  const isComposing = useAppStore((state) => state.compose !== null);
  const setSelectedEmailId = useAppStore((state) => state.setSelectedEmailId);
  const setCurrentView = useAppStore((state) => state.setCurrentView);
  const openCompose = useAppStore((state) => state.openCompose);
  const filters = useCurrentFilters();

  const context = useMemo(() => ({
    currentView,
    selectedEmailId,
    filters,
    userEmail,
    emailCount: {
      inbox: emails.inbox.length,
      sent: emails.sent.length,
    },
    recentEmails: [...emails.inbox, ...emails.sent]
      .slice(0, 10)
      .map((e) => ({
        id: e.id,
        subject: e.subject,
        from: e.from,
        date: e.date instanceof Date ? e.date.toISOString() : e.date,
        isUnread: e.isUnread,
        snippet: e.snippet?.slice(0, 100),
      })),
    composeOpen: isComposing,
  }), [currentView, selectedEmailId, filters, userEmail, emails.inbox, emails.sent, isComposing]);

  const openDraft = (to: string, subject: string, body: string) => openCompose({ to, subject, body, isAIComposed: true });

  const hasEmail = (emailId: string): boolean => {
    const { inbox, sent } = useAppStore.getState().emails;
    return [...inbox, ...sent].some((email) => email.id === emailId);
  };

  const runToolCall = (part: ChatUIMessage['parts'][number]) => {
    if (!isToolUIPart(part) || part.state !== 'output-available') return;

    switch (part.type) {
      case 'tool-openEmail':
        if (hasEmail(part.input.emailId)) setSelectedEmailId(part.input.emailId);
        break;
      case 'tool-navigateView':
        setCurrentView(part.input.view);
        break;
      case 'tool-composeEmail':
        openDraft(part.input.to, part.input.subject, part.input.body);
        break;
      case 'tool-replyToEmail':
        if (!hasEmail(part.input.emailId)) break;
        setSelectedEmailId(part.input.emailId);
        openDraft('', '', part.input.body);
        break;
    }
  };

  const chat = useChat<ChatUIMessage>({
    transport: new DefaultChatTransport({
      api: '/api/chat',
      headers: aiHeaders,
      fetch: chatFetch,
    }),
    onFinish: ({ message }) => {
      message.parts.forEach(runToolCall);
    },
  });

  const sendMessageWithContext = (text: string) =>
    chat.sendMessage({ text }, { body: { context } });

  return {
    ...chat,
    sendMessage: sendMessageWithContext,
  };
}
