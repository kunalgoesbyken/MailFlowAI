import { toast } from 'sonner';
import { getMailProvider } from './mail-service';
import { resolveAttachments } from '@/features/attachments/fetch';
import type { ComposeAttachment } from '@/features/attachments/types';
import type { SentMessage } from '@/services/mail/types';
import type { ReplyTarget } from '@/types/email';

const SEND_HOLD_MS = 10_000;

export type OutgoingEmail = {
  to: string;
  subject: string;
  body: string;
  cc?: string;
  bcc?: string;
  attachments?: ComposeAttachment[];
  replyTo?: ReplyTarget;
  draftKey?: string;
};

export type SendOptions = {
  remindInDays: number | null;
};

export type SendHandlers = {
  onSent: (email: OutgoingEmail, options: SendOptions, result: SentMessage) => void;
  onUndo: (email: OutgoingEmail, options: SendOptions) => void;
  onFailed: (email: OutgoingEmail, options: SendOptions, error: unknown) => void;
};

type PendingSend = {
  email: OutgoingEmail;
  options: SendOptions;
  handlers: SendHandlers;
  timer: ReturnType<typeof setTimeout>;
  toastId: string | number;
};

const pending = new Map<string, PendingSend>();

const takePending = (id: string): PendingSend | null => {
  const entry = pending.get(id);
  if (!entry) return null;
  pending.delete(id);
  clearTimeout(entry.timer);
  toast.dismiss(entry.toastId);
  return entry;
};

const deliver = async (email: OutgoingEmail): Promise<SentMessage> => {
  const { writer } = await getMailProvider();
  return writer.send({
    to: [email.to],
    subject: email.subject,
    body: email.body,
    cc: email.cc ? [email.cc] : undefined,
    bcc: email.bcc ? [email.bcc] : undefined,
    attachments: await resolveAttachments(email.attachments ?? []),
    threadId: email.replyTo?.threadId,
    inReplyTo: email.replyTo?.messageId,
    references: email.replyTo?.references,
  });
};

const dispatch = async (id: string): Promise<void> => {
  const entry = takePending(id);
  if (!entry) return;

  try {
    entry.handlers.onSent(entry.email, entry.options, await deliver(entry.email));
  } catch (error) {
    entry.handlers.onFailed(entry.email, entry.options, error);
  }
};

const undo = (id: string): void => {
  const entry = takePending(id);
  if (entry) entry.handlers.onUndo(entry.email, entry.options);
};

export const queueSend = (email: OutgoingEmail, options: SendOptions, handlers: SendHandlers): void => {
  const id = crypto.randomUUID();
  const toastId = toast(`Sending to ${email.to}...`, {
    duration: SEND_HOLD_MS,
    action: { label: 'Undo', onClick: () => undo(id) },
  });
  pending.set(id, { email, options, handlers, toastId, timer: setTimeout(() => void dispatch(id), SEND_HOLD_MS) });
};

export const hasPendingSends = (): boolean => pending.size > 0;

export const flushPendingSends = (): void => {
  for (const id of [...pending.keys()]) void dispatch(id);
};
