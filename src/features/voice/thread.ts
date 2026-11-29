import { senderLabel } from '@/lib/sender';
import type { Email } from '@/types/email';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import { cleanedBody } from './clean-body';
import { VOICE_LIMITS } from './limits';
import type { ThreadMessage } from './schemas';

const RECIPIENT_JOINER = ', ';

const isUserAddress = (address: string, userEmail: string | undefined): boolean =>
  !!userEmail && address.toLowerCase() === userEmail.toLowerCase();

export const isFromUser = (email: Email, userEmail: string | undefined): boolean =>
  email.labels.includes(SYSTEM_LABEL.sent) || isUserAddress(email.from.email, userEmail);

export const replyAddress = (email: Email, userEmail: string | undefined): string => {
  if (!isFromUser(email, userEmail)) return email.from.email;
  const others = email.to.filter((recipient) => !isUserAddress(recipient.email, userEmail));
  return (others.length ? others : email.to).map((recipient) => recipient.email).join(RECIPIENT_JOINER);
};

const timeOf = (email: Email): number => new Date(email.date).getTime() || 0;

export const expectsReply = (email: Email, userEmail: string | undefined): boolean =>
  !isFromUser(email, userEmail) && !email.hasListUnsubscribe;

const isoDate = (email: Email): string => {
  const time = new Date(email.date).getTime();
  return Number.isNaN(time) ? '' : new Date(time).toISOString();
};

export const toThreadPayload = (
  thread: Email[],
  userEmail: string | undefined,
  max: number,
  newestChars: number = VOICE_LIMITS.messageChars
): ThreadMessage[] =>
  [...thread]
    .sort((a, b) => timeOf(b) - timeOf(a))
    .slice(0, max)
    .map((email, index) => ({
      from: senderLabel(email.from),
      fromMe: isFromUser(email, userEmail),
      date: isoDate(email),
      subject: email.subject,
      body: cleanedBody(email, index === 0 ? newestChars : VOICE_LIMITS.olderMessageChars),
    }));

export const pickReply = (thread: Email[], userEmail: string | undefined): { email: Email; to: string } => {
  const last = thread[thread.length - 1];
  const other = [...thread].reverse().find((email) => !isFromUser(email, userEmail));
  const email = other ?? last;
  return { email, to: replyAddress(email, userEmail) };
};

export const toStyleSamples = (sent: Email[]): string[] =>
  sent
    .map((email) => cleanedBody(email, VOICE_LIMITS.sampleChars))
    .filter((sample) => sample.length >= VOICE_LIMITS.minSampleChars)
    .slice(0, VOICE_LIMITS.maxSamples);
