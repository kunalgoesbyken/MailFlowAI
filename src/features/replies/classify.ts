import type { Email } from '@/types/email';
import { normalizeAddress } from '@/lib/address';
import { isBulkSender } from '@/features/cleanup/bulk-sender';
import { isAutomatedAddress } from '@/features/cleanup/cold';
import { isFromUser } from '@/features/voice/thread';
import { BULK_CATEGORY_LABELS, SYSTEM_LABEL } from '@/services/mail/system-labels';
import { AWAITING_AFTER_MS } from './constants';

export type ReplyLabelIds = { needs: string | null; awaiting: string | null; skip: ReadonlySet<string> };

export type LabelEdits = {
  addNeeds: Email[];
  addAwaiting: Email[];
  clearNeeds: Email[];
  clearAwaiting: Email[];
};

const HIDDEN_LABELS: readonly string[] = [SYSTEM_LABEL.draft, SYSTEM_LABEL.trash, SYSTEM_LABEL.spam];

const timeOf = (email: Email): number => new Date(email.date).getTime() || 0;

const isLive = (email: Email): boolean => !email.labels.some((label) => HIDDEN_LABELS.includes(label));

const inChronologicalOrder = (thread: readonly Email[]): Email[] =>
  thread
    .map((email, position) => ({ email, position }))
    .sort((a, b) => timeOf(a.email) - timeOf(b.email) || a.position - b.position)
    .map(({ email }) => email);

const isBulk = (email: Email): boolean => isBulkSender(email) || email.labels.some((label) => BULK_CATEGORY_LABELS.includes(label));

const isAddressedTo = (email: Email, account: string): boolean => email.to.some((person) => normalizeAddress(person.email) === account);

const realRecipients = (email: Email, account: string): string[] =>
  [...email.to, ...(email.cc ?? [])]
    .map((person) => normalizeAddress(person.email))
    .filter((address) => address.includes('@') && address !== account && !isAutomatedAddress(address));

const needsReply = (latest: Email, account: string, skip: ReadonlySet<string>): boolean =>
  !isFromUser(latest, account) &&
  isAddressedTo(latest, account) &&
  !isBulk(latest) &&
  !latest.labels.some((label) => skip.has(label));

const isAwaitingReply = (latest: Email, account: string, now: number): boolean =>
  isFromUser(latest, account) && realRecipients(latest, account).length > 0 && now - timeOf(latest) >= AWAITING_AFTER_MS;

const carries = (labelId: string | null, email: Email): boolean => labelId !== null && email.labels.includes(labelId);

export const planThread = (thread: readonly Email[], account: string, now: number, labels: ReplyLabelIds): LabelEdits => {
  const ordered = inChronologicalOrder(thread);
  const live = ordered.filter(isLive);
  const latest = live[live.length - 1];
  const edits: LabelEdits = { addNeeds: [], addAwaiting: [], clearNeeds: [], clearAwaiting: [] };
  if (!latest) return edits;

  const needsOn = needsReply(latest, account, labels.skip) ? latest : null;
  const awaitingOn = isAwaitingReply(latest, account, now) ? latest : null;
  if (needsOn && !carries(labels.needs, needsOn)) edits.addNeeds.push(needsOn);
  if (awaitingOn && !carries(labels.awaiting, awaitingOn)) edits.addAwaiting.push(awaitingOn);

  const superseded = (email: Email): boolean => email.id !== latest.id;
  edits.clearNeeds = ordered.filter((email) => carries(labels.needs, email) && superseded(email));
  edits.clearAwaiting = ordered.filter((email) => carries(labels.awaiting, email) && superseded(email));
  return edits;
};
