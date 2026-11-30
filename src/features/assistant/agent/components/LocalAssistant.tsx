import { ChatLayout, MessageBubble } from '../../ChatLayout';
import { LocalAiPanel } from '@/features/local-ai/components/LocalAiPanel';
import { useLocalAi } from '@/features/local-ai/useLocalAi';
import { Notice } from '@/components/ui/notice';
import { useLocalAgent } from '../useLocalAgent';
import { ActivityList } from './ActivityList';
import { ListedEmails } from '../../email-list/ListedEmails';
import { ProposalCard } from './ProposalCard';

export function LocalAssistant() {
  const { status, justDownloaded, acknowledgeReady } = useLocalAi();
  const agent = useLocalAgent();
  const isReady = status === 'ready';
  const showPanel = !isReady || justDownloaded;

  return (
    <ChatLayout
      scrollKey={agent.entries}
      isEmpty={agent.entries.length === 0}
      isBusy={agent.busy}
      isWorking={agent.busy}
      disabled={!isReady}
      error={
        agent.error ? (
          <Notice variant="error" className="rounded-lg px-3 py-1 text-xs">
            {agent.error}
          </Notice>
        ) : null
      }
      footer={
        <>
          {showPanel && (
            <div className="mb-2">
              <LocalAiPanel />
            </div>
          )}
          <ActivityList items={agent.activity} onUndo={(id) => void agent.undo(id)} />
        </>
      }
      canClear={agent.entries.length > 0}
      onSend={(text) => {
        acknowledgeReady();
        void agent.send(text);
      }}
      onStop={agent.stop}
      onClear={agent.reset}
    >
      {agent.entries.map((entry) => {
        if (entry.kind === 'emails') return <ListedEmails key={entry.id} emails={entry.emails} />;
        if (entry.kind === 'proposal') {
          return (
            <ProposalCard
              key={entry.id}
              proposal={entry.proposal}
              status={entry.status}
              onApprove={() => void agent.approve(entry)}
              onCancel={() => agent.cancel(entry)}
            />
          );
        }
        return <MessageBubble key={entry.id} role={entry.kind} text={entry.text} />;
      })}
    </ChatLayout>
  );
}
