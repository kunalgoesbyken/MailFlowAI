import type { Email } from '@/types/email';
import { cleanedBody } from './clean-body';
import { VOICE_LIMITS } from './limits';
import type { ThreadMessage } from './schemas';

const SENT_LABEL = 'SENT';

export const isFromUser = (email: Email, userEmail: string | undefined): boolean =>
  email.labels.includes(SENT_LABEL) || (!!userEmail && email.from.email.toLowerCase() === userEmail.toLowerCase());

const timeOf = (email: Email): number => new Date(email.date).getTime() || 0;

export const expectsReply = (email: Email, userEmail: string | undefined): boolean =>
  !isFromUser(email, userEmail) && !email.hasListUnsubscribe;

const isoDate = (email: Email): string => {
  const time = new Date(email.date).getTime();
  return Number.isNaN(time) ? '' : new Date(time).toISOString();
};

export const toThreadPayload = (thread: Email[], userEmail: string | undefined, max: number): ThreadMessage[] =>
  [...thread]
    .sort((a, b) => timeOf(b) - timeOf(a))
    .slice(0, max)
    .map((email) => ({
      from: email.from.name || email.from.email,
      fromMe: isFromUser(email, userEmail),
      date: isoDate(email),
      subject: email.subject,
      body: cleanedBody(email, VOICE_LIMITS.messageChars),
    }));

export const pickReply = (thread: Email[], userEmail: string | undefined): { email: Email; to: string } => {
  const last = thread[thread.length - 1];
  const other = [...thread].reverse().find((email) => !isFromUser(email, userEmail));
  if (other) return { email: other, to: other.from.email };
  return { email: last, to: last.to[0]?.email ?? '' };
};

export const toStyleSamples = (sent: Email[]): string[] =>
  sent
    .map((email) => cleanedBody(email, VOICE_LIMITS.sampleChars))
    .filter((sample) => sample.length >= VOICE_LIMITS.minSampleChars)
    .slice(0, VOICE_LIMITS.maxSamples);
