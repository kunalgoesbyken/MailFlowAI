import type { Email } from '@/types/email';
import { archiveEmails, changeLabels, moveToInbox, setRead, setStarred, trashEmails, type Revert } from '@/features/bulk/ops';
import { snoozeEmail, unsnoozeNow } from '@/features/flow/snooze';
import type { SnoozedRecord } from '@/features/flow/snooze-store';
import { wakeAtFor } from '@/features/rules/runner';
import type { Proposal, ProposalExtra } from './proposals';
import type { ChangeTool } from './protocol';

const MISSING_LABEL = 'The proposal has no label';
const MISSING_TIME = 'The proposal has no snooze time';

const snoozeAll = async (emails: Email[], { until }: ProposalExtra): Promise<Revert> => {
  if (!until) throw new Error(MISSING_TIME);
  const wakeAt = wakeAtFor(until);
  const records: SnoozedRecord[] = [];
  try {
    for (const email of emails) records.push(await snoozeEmail(email, wakeAt));
  } catch (error) {
    for (const record of records) await unsnoozeNow(record).catch(() => undefined);
    throw error;
  }
  return async () => {
    for (const record of records) await unsnoozeNow(record);
  };
};

const labelId = ({ label }: ProposalExtra): string => {
  if (!label) throw new Error(MISSING_LABEL);
  return label.id;
};

const RUNNERS: Record<ChangeTool, (emails: Email[], extra: ProposalExtra) => Promise<Revert>> = {
  archive: archiveEmails,
  trash: trashEmails,
  markRead: (emails) => setRead(emails, true),
  markUnread: (emails) => setRead(emails, false),
  star: (emails) => setStarred(emails, true),
  unstar: (emails) => setStarred(emails, false),
  moveToInbox,
  addLabel: (emails, extra) => changeLabels(emails, { add: [labelId(extra)], remove: [] }),
  removeLabel: (emails, extra) => changeLabels(emails, { add: [], remove: [labelId(extra)] }),
  snooze: snoozeAll,
};

export const applyProposal = ({ tool, emails, extra }: Proposal): Promise<Revert> => RUNNERS[tool](emails, extra);
