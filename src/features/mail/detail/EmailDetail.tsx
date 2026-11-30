import { useEffect, useRef, useMemo, memo, useState } from 'react';
import { Forward, Reply, ReplyAll } from 'lucide-react';
import type { Email } from '@/types/email';
import { useAppStore } from '@/store';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { EmailDetailHeader } from './EmailDetailHeader';
import { EmailMessageCard } from './EmailMessageCard';
import { ReplyWithAI } from '@/features/voice/components/ReplyWithAI';
import { SmartReplyChips } from '@/features/voice/components/SmartReplyChips';
import { archiveEmail, deleteEmail, markAsRead, moveEmailToInbox, starEmail } from '../actions';
import { startForward, startReply } from '../compose/start';
import { replyAllCc, startReplyAll } from './reply-all';
import { useThread } from './useThread';

const PILL = 'rounded-full px-4';

export const EmailDetail = memo(function EmailDetail({ email }: { email: Email }) {
  const setSelectedEmailId = useAppStore((state) => state.setSelectedEmailId);
  const userEmail = useAppStore((state) => state.user?.emailAddress);
  const { thread, isLoading } = useThread(email.threadId);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(() => new Set([email.id]));

  const onBack = () => setSelectedEmailId(null);

  useEffect(() => {
    const scroller = scrollRef.current;
    const newest = scroller?.querySelector('article:last-of-type');
    if (!scroller || !newest) return;
    scroller.scrollTo({ top: newest.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop });
  }, [thread]);

  const displayEmails = useMemo(
    () => (thread ? [...thread].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()) : [email]),
    [thread, email]
  );

  const lastEmail = displayEmails[displayEmails.length - 1];
  const canReplyAll = replyAllCc(lastEmail, userEmail) !== '';

  const expand = (id: string): void => setExpandedIds((current) => new Set(current).add(id));

  const thenBack = (action: (id: string) => unknown) => (id: string) => {
    void action(id);
    onBack();
  };

  return (
    <div className="flex h-full flex-col bg-surface">
      <EmailDetailHeader
        email={email}
        onBack={onBack}
        onStar={starEmail}
        onArchive={thenBack(archiveEmail)}
        onDelete={thenBack(deleteEmail)}
        onMarkUnread={thenBack((id) => markAsRead(id, false))}
        onMoveToInbox={thenBack(moveEmailToInbox)}
      />

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-4xl">
          {displayEmails.map((msg) => (
            <EmailMessageCard
              key={msg.id}
              msg={msg}
              isExpanded={msg.id === lastEmail.id || expandedIds.has(msg.id)}
              onExpand={() => expand(msg.id)}
            />
          ))}
          {isLoading && (
            <p className="flex items-center gap-2 px-4 py-3 text-xs text-ink-muted md:px-6">
              <Spinner size="xs" />
              Loading conversation
            </p>
          )}
        </div>
      </div>

      <SmartReplyChips thread={thread ? displayEmails : null} />

      <footer className="flex shrink-0 flex-wrap gap-2 px-4 py-3 md:px-6">
        <Button variant="outline" className={PILL} onClick={() => startReply(lastEmail.id)}>
          <Reply />
          Reply
        </Button>
        {canReplyAll && (
          <Button variant="outline" className={PILL} onClick={() => startReplyAll(lastEmail.id)}>
            <ReplyAll />
            Reply all
          </Button>
        )}
        <Button variant="outline" className={PILL} onClick={() => startForward(lastEmail.id)}>
          <Forward />
          Forward
        </Button>
        <ReplyWithAI thread={thread ? displayEmails : null} />
      </footer>
    </div>
  );
});
