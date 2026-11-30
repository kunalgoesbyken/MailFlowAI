import type { Email } from '@/types/email';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import type { MatchContext } from './match';
import { planRun, type EmailPlan } from './plan';
import { describeAction, fullLabelName, type Rule } from './schema';

const PREVIEW_ID = 'preview';
const UNLIMITED = { maxActions: Number.POSITIVE_INFINITY, maxDrafts: Number.POSITIVE_INFINITY };

export type PreviewRow = { email: Email; effects: string[] };

const describeEffects = ({ email, labels, archive, markRead, star, snooze, draft }: EmailPlan): string[] => {
  const effects = labels.map((name) => `Add label ${fullLabelName(name)}`);
  if (archive) effects.push('Archive');
  if (markRead) effects.push(email.isUnread ? 'Mark as read' : 'Mark as read (already read)');
  if (star) effects.push(email.labels.includes(SYSTEM_LABEL.starred) ? 'Star (already starred)' : 'Star');
  if (snooze) effects.push(describeAction({ type: 'snooze', until: snooze }));
  if (draft) effects.push('Save a reply draft in Gmail Drafts (not sent)');
  return effects;
};

export const previewRule = (rule: Rule, emails: readonly Email[], account: string, context: MatchContext): PreviewRow[] =>
  planRun({
    account,
    emails,
    sources: [{ id: PREVIEW_ID, name: rule.name, rule, since: null }],
    ledger: new Set(),
    context,
    limits: UNLIMITED,
  }).plans.map((plan) => ({ email: plan.email, effects: describeEffects(plan) }));
