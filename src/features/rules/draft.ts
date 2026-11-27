import { aiPost } from '@/lib/ai-client';
import type { GmailService } from '@/services/gmail';
import type { Email } from '@/types/email';
import { VOICE_LIMITS } from '@/features/voice/limits';
import { replySubject } from '@/features/voice/reply-compose';
import type { StyleProfile } from '@/features/voice/schemas';
import { isFromUser, pickReply, toThreadPayload } from '@/features/voice/thread';

const DRAFT_LABEL = 'DRAFT';

export type DraftVoice = { style: StyleProfile | null; senderName: string | undefined };

const newest = (thread: Email[]): Email =>
  thread.reduce((latest, email) => (new Date(email.date).getTime() > new Date(latest.date).getTime() ? email : latest));

export const createReplyDraft = async (
  gmail: GmailService,
  email: Email,
  account: string,
  instruction: string,
  voice: DraftVoice
): Promise<string | null> => {
  const fetched = await gmail.getThread(email.threadId).catch(() => []);
  const thread = fetched.filter((message) => !message.labels.includes(DRAFT_LABEL));
  const messages = thread.length > 0 ? thread : [email];
  if (isFromUser(newest(messages), account)) return null;

  const { email: target, to } = pickReply(messages, account);
  if (!to) return null;

  const { draft } = await aiPost<{ draft: string }>('/api/ai/draft', {
    threadNewestFirst: toThreadPayload(messages, account, VOICE_LIMITS.threadMessages),
    intent: instruction || undefined,
    style: voice.style,
    senderName: voice.senderName,
  });

  const { id } = await gmail.createDraft({
    to: [to],
    subject: replySubject(target.subject),
    body: draft,
    threadId: target.threadId,
    inReplyTo: target.messageId,
    references: target.references,
  });
  return id;
};
