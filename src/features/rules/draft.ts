import { aiPost } from '@/lib/ai-client';
import { draftOutputSchema } from '@/features/voice/schemas';
import type { MailProvider } from '@/services/mail/ports';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import type { Email } from '@/types/email';
import { VOICE_LIMITS } from '@/features/voice/limits';
import { replySubject } from '@/lib/subject';
import type { StyleProfile } from '@/features/voice/schemas';
import { isFromUser, pickReply, toThreadPayload } from '@/features/voice/thread';

export type DraftVoice = { style: StyleProfile | null; senderName: string | undefined };

const newest = (thread: Email[]): Email =>
  thread.reduce((latest, email) => (new Date(email.date).getTime() > new Date(latest.date).getTime() ? email : latest));

export const createReplyDraft = async (
  { reader, writer }: Pick<MailProvider, 'reader' | 'writer'>,
  email: Email,
  account: string,
  instruction: string,
  voice: DraftVoice
): Promise<string | null> => {
  const fetched = await reader.thread(email.threadId).catch(() => []);
  const thread = fetched.filter((message) => !message.labels.includes(SYSTEM_LABEL.draft));
  const messages = thread.length > 0 ? thread : [email];
  if (isFromUser(newest(messages), account)) return null;

  const { email: target, to } = pickReply(messages, account);
  if (!to) return null;

  const { draft } = await aiPost(
    '/api/ai/draft',
    {
      threadNewestFirst: toThreadPayload(messages, account, VOICE_LIMITS.threadMessages),
      intent: instruction || undefined,
      style: voice.style,
      senderName: voice.senderName,
    },
    undefined,
    draftOutputSchema
  );

  const { id } = await writer.createDraft({
    to: [to],
    subject: replySubject(target.subject),
    body: draft,
    threadId: target.threadId,
    inReplyTo: target.messageId,
    references: target.references,
  });
  return id;
};
