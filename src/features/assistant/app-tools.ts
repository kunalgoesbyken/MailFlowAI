import { getToolName, isToolUIPart, type UIMessage } from 'ai';
import type { z } from 'zod';
import { useAppStore } from '@/store';
import type { ComposeDraft } from '@/store/types';
import type { Email } from '@/types/email';
import { clearComposeAttachments } from '@/features/attachments/compose-store';
import { findEmail } from '@/features/flow/selection';
import { buildReplyCompose } from '@/features/mail/compose/reply-compose';
import { pickReply } from '@/features/voice/thread';
import { APP_TOOL_INPUTS } from './chat-tools';

type AppToolName = keyof typeof APP_TOOL_INPUTS;

const appTool =
  <Schema extends z.ZodTypeAny>(schema: Schema, run: (input: z.output<Schema>) => void) =>
  (input: unknown): void => {
    const parsed = schema.safeParse(input);
    if (parsed.success) run(parsed.data);
  };

const openDraft = (draft: Partial<ComposeDraft>): void => {
  clearComposeAttachments();
  useAppStore.getState().openCompose({ ...draft, isAIComposed: true });
};

const openEmail = ({ emailId }: { emailId: string }): void => {
  const email = findEmail(emailId);
  if (email) useAppStore.getState().setSelectedEmailId(email.id);
};

export const openReplyDraft = (email: Email, body: string): void => {
  const { setSelectedEmailId, user } = useAppStore.getState();
  setSelectedEmailId(email.id);
  const { to } = pickReply([email], user?.emailAddress);
  openDraft(buildReplyCompose(email, { to, draft: body }));
};

const replyToEmail = ({ emailId, body }: { emailId: string; body: string }): void => {
  const email = findEmail(emailId);
  if (email) openReplyDraft(email, body);
};

const APP_TOOLS: Record<AppToolName, (input: unknown) => void> = {
  openEmail: appTool(APP_TOOL_INPUTS.openEmail, openEmail),
  navigateView: appTool(APP_TOOL_INPUTS.navigateView, ({ view }) => useAppStore.getState().setCurrentView(view)),
  composeEmail: appTool(APP_TOOL_INPUTS.composeEmail, openDraft),
  replyToEmail: appTool(APP_TOOL_INPUTS.replyToEmail, replyToEmail),
};

const isAppTool = (name: string): name is AppToolName => Object.keys(APP_TOOLS).includes(name);

export const runAppTools = (message: UIMessage): void => {
  for (const part of message.parts) {
    if (!isToolUIPart(part) || part.state !== 'output-available') continue;
    const name = getToolName(part);
    if (isAppTool(name)) APP_TOOLS[name](part.input);
  }
};
