import type { Email } from '@/types/email';
import { isFromUser } from '@/features/voice/thread';
import { DAY_MS, MINUTE_MS } from '@/lib/time';
import { ledgerKey } from './db';
import { ruleMatches, type MatchContext } from './match';
import type { Rule, SnoozeUntil } from './schema';

export const AUTO_DRAFT_ID = 'auto-draft';
export const DRAFTED_ID = 'drafted';
export const AUTO_DRAFT_NAME = 'Auto-draft replies';

const CLOCK_SKEW_MS = 15 * MINUTE_MS;
export const LEDGER_RETENTION_MS = 120 * DAY_MS;

export type RunLimits = { maxActions: number; maxDrafts: number };

export type EmailPlan = {
  email: Email;
  ruleIds: string[];
  ruleNames: string[];
  labels: string[];
  archive: boolean;
  markRead: boolean;
  star: boolean;
  snooze: SnoozeUntil | null;
  draft: { instruction: string } | null;
};

export type PlanSource = {
  id: string;
  name: string;
  rule: Rule | null;
  since: number | null;
};

type PlanInput = {
  account: string;
  emails: readonly Email[];
  sources: PlanSource[];
  ledger: ReadonlySet<string>;
  context: MatchContext;
  limits: RunLimits;
};

type PlanResult = { plans: EmailPlan[]; capped: boolean };

const emptyPlan = (email: Email): EmailPlan => ({
  email,
  ruleIds: [],
  ruleNames: [],
  labels: [],
  archive: false,
  markRead: false,
  star: false,
  snooze: null,
  draft: null,
});

const timeOf = (email: Email): number => new Date(email.date).getTime();

const inWindow = (email: Email, since: number | null, now: number): boolean => {
  if (since === null) return true;
  const sentAt = timeOf(email);
  return Number.isFinite(sentAt) && sentAt >= since - CLOCK_SKEW_MS && sentAt >= now - LEDGER_RETENTION_MS;
};

export const wantsDraft = (source: PlanSource): string | null => {
  if (!source.rule) return '';
  const action = source.rule.actions.find((item) => item.type === 'draftReply');
  return action ? action.instruction : null;
};

const sourceMatches = (source: PlanSource, email: Email, input: PlanInput): boolean =>
  source.rule
    ? ruleMatches(source.rule, email, input.context)
    : input.context.categoryOf(email) === 'needs-reply' && !isFromUser(email, input.account);

const merge = (plan: EmailPlan, source: PlanSource): void => {
  plan.ruleIds.push(source.id);
  plan.ruleNames.push(source.name);
  for (const action of source.rule?.actions ?? []) {
    if (action.type === 'label' && !plan.labels.includes(action.name)) plan.labels.push(action.name);
    if (action.type === 'archive') plan.archive = true;
    if (action.type === 'markRead') plan.markRead = true;
    if (action.type === 'star') plan.star = true;
    if (action.type === 'snooze') plan.snooze ??= action.until;
  }
  if (plan.snooze) plan.archive = false;
};

const countActions = (plan: EmailPlan): number =>
  plan.labels.length + Number(plan.archive) + Number(plan.markRead) + Number(plan.star) + Number(plan.snooze !== null) + Number(plan.draft !== null);

export const planRun = (input: PlanInput): PlanResult => {
  const { account, ledger, context, limits } = input;
  const plans: EmailPlan[] = [];
  let actions = 0;
  let drafts = 0;
  let capped = false;

  const newestFirst = [...input.emails].sort((a, b) => (timeOf(b) || 0) - (timeOf(a) || 0));

  for (const email of newestFirst) {
    const plan = emptyPlan(email);
    const drafted = ledger.has(ledgerKey(account, DRAFTED_ID, email.id));

    for (const source of input.sources) {
      if (!inWindow(email, source.since, context.now)) continue;
      if (ledger.has(ledgerKey(account, source.id, email.id))) continue;
      if (!sourceMatches(source, email, input)) continue;

      const instruction = drafted ? null : wantsDraft(source);
      if (instruction !== null && !plan.draft) {
        if (drafts >= limits.maxDrafts) {
          capped = true;
          continue;
        }
        plan.draft = { instruction };
      }
      merge(plan, source);
    }

    if (plan.ruleIds.length === 0) continue;
    const cost = countActions(plan);
    if (actions + cost > limits.maxActions) {
      capped = true;
      continue;
    }
    actions += cost;
    if (plan.draft) drafts += 1;
    plans.push(plan);
  }

  return { plans, capped };
};
