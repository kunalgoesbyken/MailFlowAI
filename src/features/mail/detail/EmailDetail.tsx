import { useEffect, useRef, useMemo, memo, useState } from 'react';
import { Forward, Loader2, Reply } from 'lucide-react';
import type { Email } from '@/types/email';
import { useAppStore } from '@/store';
import { Button } from '@/components/ui/button';
import { EmailDetailHeader } from './EmailDetailHeader';
import { EmailMessageCard } from './EmailMessageCard';
import { ReplyWithAI } from '@/features/voice/components/ReplyWithAI';
import { SmartReplyChips } from '@/features/voice/components/SmartReplyChips';
import { archiveEmail, deleteEmail, markAsRead, starEmail } from '../actions';
import { startForward, startReply } from '../compose/start';
import { useThread } from './useThread';

const COLLAPSE_THRESHOLD = 3;

export const EmailDetail = memo(function EmailDetail({ email }: { email: Email }) {
  const setSelectedEmailId = useAppStore((state) => state.setSelectedEmailId);
  const { thread, isLoading } = useThread(email.threadId);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);

  const onBack = () => setSelectedEmailId(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [thread]);

  const displayEmails = useMemo(
    () => (thread ? [...thread].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()) : [email]),
    [thread, email]
  );

  const isCollapsed = displayEmails.length > COLLAPSE_THRESHOLD && !isExpanded;
  const visibleEmails = isCollapsed
    ? [displayEmails[0], ...displayEmails.slice(-(COLLAPSE_THRESHOLD - 1))]
    : displayEmails;
  const hiddenCount = displayEmails.length - visibleEmails.length;
  const lastEmail = displayEmails[displayEmails.length - 1];

  const thenBack = (action: (id: string) => unknown) => (id: string) => {
    void action(id);
    onBack();
  };

  return (
    <div className="flex h-full flex-col bg-surface">
      <EmailDetailHeader
        email={email}
        displayEmails={displayEmails}
        onBack={onBack}
        onReply={startReply}
        onForward={startForward}
        onStar={starEmail}
        onArchive={thenBack(archiveEmail)}
        onDelete={thenBack(deleteEmail)}
        onMarkUnread={thenBack((id) => markAsRead(id, false))}
      />

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4">
        <div className="mx-auto max-w-3xl">
          {visibleEmails.map((msg, index) => (
            <div key={msg.id}>
              {isCollapsed && index === 1 && (
                <Button variant="ghost" size="sm" className="my-2 w-full" onClick={() => setIsExpanded(true)}>
                  Show {hiddenCount} earlier {hiddenCount === 1 ? 'message' : 'messages'}
                </Button>
              )}
              <EmailMessageCard msg={msg} />
            </div>
          ))}
          {isLoading && (
            <p className="flex items-center gap-2 py-3 text-xs text-neutral-500">
              <Loader2 className="h-3 w-3 animate-spin" />
              Loading conversation
            </p>
          )}
        </div>
      </div>

      <SmartReplyChips thread={thread ? displayEmails : null} />

      <footer className="flex shrink-0 gap-2 border-t border-neutral-200 px-4 py-3 dark:border-neutral-800">
        <Button variant="outline" onClick={() => startReply(lastEmail.id)}>
          <Reply />
          Reply
        </Button>
        <ReplyWithAI thread={thread ? displayEmails : null} />
        <Button variant="outline" onClick={() => startForward(lastEmail.id)}>
          <Forward />
          Forward
        </Button>
      </footer>
    </div>
  );
});
