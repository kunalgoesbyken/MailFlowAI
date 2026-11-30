import { useCallback, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { useAppStore } from '@/store';
import { describeAiError } from '@/lib/ai-error-message';
import { toastError } from '@/lib/error-message';
import { showUndoToast } from '@/features/bulk/undo';
import { getMailProvider } from '@/features/flow/mail-service';
import { findEmail } from '@/features/flow/selection';
import { openEmail } from '@/features/flow/open-email';
import { ensureLocalAiReady } from '@/features/local-ai/store';
import { isAbort } from '@/features/local-ai/errors';
import { buildChatContext } from '../chat-request';
import { MAX_LISTED_EMAILS, listedFromEmail } from '../email-list/listed-email';
import { openReplyDraft } from '../app-tools';
import { useAssistantContext } from '../useAssistantContext';
import { applyProposal } from './apply';
import { createKnownEmails } from './known-emails';
import { runAgentTurn } from './loop';
import { createDecider } from './model';
import { toTranscript, useAgentSession, type ChatEntry } from './store';
import { proposeChange, runReadTool, type AgentEnv } from './tools';

const APPLY_FAILED = 'Could not apply that change';

const uiActions: AgentEnv['ui'] = {
  open: openEmail,
  navigate: (view) => useAppStore.getState().setCurrentView(view),
  draftReply: openReplyDraft,
};

const contextEmails = (context: ReturnType<typeof buildChatContext>) =>
  [...context.emailIds].flatMap((id) => findEmail(id) ?? []);

export const useLocalAgent = () => {
  const rawContext = useAssistantContext();
  const userEmail = useAppStore((state) => state.user?.emailAddress);
  const session = useAgentSession();
  const controller = useRef<AbortController | null>(null);

  const account = useRef(userEmail);

  useEffect(() => {
    if (account.current === userEmail) return;
    account.current = userEmail;
    useAgentSession.getState().reset();
  }, [userEmail]);

  useEffect(() => () => controller.current?.abort(), []);

  const send = useCallback(
    async (text: string): Promise<void> => {
      const store = useAgentSession.getState();
      const prior = toTranscript(store.entries);
      store.addMessage('user', text);
      store.setError(null);
      store.setBusy(true);
      const current = new AbortController();
      controller.current = current;

      try {
        await ensureLocalAiReady();
        const context = buildChatContext(rawContext);
        const env: AgentEnv = { provider: getMailProvider, known: createKnownEmails(contextEmails(context)), ui: uiActions };
        const { reply, emails } = await runAgentTurn({
          transcript: [...prior, { role: 'user', text }],
          signal: current.signal,
          deps: {
            decide: createDecider(context.data),
            read: (tool, args) => runReadTool(env, tool, args),
            propose: (tool, args) => proposeChange(env, tool, args),
            onProposal: (proposal) => useAgentSession.getState().addProposal(proposal),
            onActivity: (activity) => useAgentSession.getState().addActivity(activity),
            show: (ids) => env.known.resolve(ids).emails.slice(0, MAX_LISTED_EMAILS).map(listedFromEmail),
          },
        });
        useAgentSession.getState().addMessage('assistant', reply);
        if (emails.length > 0) useAgentSession.getState().addEmails(emails);
      } catch (error) {
        if (!isAbort(error) && !current.signal.aborted) useAgentSession.getState().setError(describeAiError(error));
      } finally {
        if (controller.current === current) controller.current = null;
        useAgentSession.getState().setBusy(false);
      }
    },
    [rawContext]
  );

  const stop = useCallback(() => controller.current?.abort(), []);

  const approve = useCallback(async (entry: Extract<ChatEntry, { kind: 'proposal' }>): Promise<void> => {
    const store = useAgentSession.getState();
    store.setStatus(entry.id, 'applying');
    try {
      const revert = await applyProposal(entry.proposal);
      store.setStatus(entry.id, 'approved');
      store.addActivity(entry.proposal.done, revert);
      showUndoToast(entry.proposal.done, revert);
    } catch (error) {
      store.setStatus(entry.id, 'failed');
      toastError(error, APPLY_FAILED);
    }
  }, []);

  const cancel = useCallback((entry: Extract<ChatEntry, { kind: 'proposal' }>): void => {
    const store = useAgentSession.getState();
    store.setStatus(entry.id, 'cancelled');
    store.addActivity(`Cancelled: ${entry.proposal.title}`);
  }, []);

  const reset = useCallback(() => {
    controller.current?.abort();
    useAgentSession.getState().reset();
  }, []);

  const undo = useCallback(async (activityId: string): Promise<void> => {
    const store = useAgentSession.getState();
    const item = store.activity.find((candidate) => candidate.id === activityId);
    if (!item?.revert || item.undone) return;
    try {
      await item.revert();
      store.markUndone(activityId);
      toast.success('Undone');
    } catch (error) {
      toastError(error, 'Could not undo that');
    }
  }, []);

  return { ...session, send, stop, approve, cancel, undo, reset };
};
