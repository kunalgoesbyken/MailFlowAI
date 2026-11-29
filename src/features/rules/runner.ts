import type { Email } from '@/types/email';
import type { MailProvider } from '@/services/mail/ports';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import { useAppStore } from '@/store';
import { remainingAiCredits } from '@/lib/ai-credits-store';
import { resolveBackend } from '@/features/local-ai/backend';
import { senderLabel } from '@/lib/sender';
import { foldText } from '@/lib/text-fold';
import { MINUTE_MS } from '@/lib/time';
import { getAccount } from '@/features/flow/account';
import { getMailProvider } from '@/features/flow/mail-service';
import { resolveModified } from '@/services/mail/modified-id';
import { snoozeEmail } from '@/features/flow/snooze';
import { getSnoozePresets } from '@/features/flow/snooze-times';
import type { LabelIndex } from '@/features/triage/label-service';
import { categoryOf } from '@/features/triage/selectors';
import { labelService } from '@/features/triage/session';
import { useTriageStore } from '@/features/triage/store';
import {
  addLedger,
  deleteHistory,
  deleteLedger,
  ledgerKey,
  listHistory,
  listLedger,
  listRules,
  loadSettings,
  putHistory,
  type HistoryEntry,
  type LedgerEntry,
} from './db';
import { createReplyDraft, type DraftVoice } from './draft';
import { errorMessage } from './errors';
import { applyLocalChange, findInInbox } from './inbox-sync';
import { AI_DRAFT_LABEL, reservedLabelProblem } from './labels';
import { NO_FIRST_TIME_SENDERS, loadFirstTimeSenders } from './first-time';
import { usesCategory, usesFirstTimeSender, type MatchContext } from './match';
import {
  AUTO_DRAFT_ID,
  AUTO_DRAFT_NAME,
  DRAFTED_ID,
  LEDGER_RETENTION_MS,
  planRun,
  wantsDraft,
  type EmailPlan,
  type PlanSource,
  type RunLimits,
} from './plan';
import { fullLabelName, type SnoozeUntil } from './schema';
import type { RunSummary } from './store';

export const RUN_LIMITS: RunLimits = { maxActions: 40, maxDrafts: 3 };
export const RUN_INTERVAL_MS = 3 * MINUTE_MS;

const HISTORY_LIMIT = 200;
const SUMMARY_TEXT_CHARS = 200;

type RunOptions = { voice: DraftVoice; onlyRuleId?: string; allowDrafts: boolean };

export const emptySummary = (): RunSummary => ({ at: Date.now(), emails: 0, failed: 0, capped: false });

export const wakeAtFor = (until: SnoozeUntil): Date => {
  const presets = getSnoozePresets();
  const preset = presets.find((item) => item.id === until) ?? presets.find((item) => item.id === 'tomorrow');
  if (!preset) throw new Error('No snooze time is available');
  return preset.at;
};

export const buildContext = (
  now: number,
  labelIndex: LabelIndex = useTriageStore.getState().labelIndex,
  firstTimeSenders: ReadonlySet<string> = NO_FIRST_TIME_SENDERS
): MatchContext => ({
  now,
  categoryOf: (email) => categoryOf(email.labels, labelIndex),
  firstTimeSenders,
});

const loadCategories = async (sources: PlanSource[]): Promise<void> => {
  if (!sources.some((source) => !source.rule || usesCategory(source.rule))) return;
  await labelService.load().catch((error: unknown) => console.error('Automation labels failed to load', errorMessage(error)));
};

const loadSenders = async (sources: PlanSource[], inbox: readonly Email[], account: string, now: number): Promise<ReadonlySet<string>> => {
  if (!sources.some((source) => source.rule && usesFirstTimeSender(source.rule))) return NO_FIRST_TIME_SENDERS;
  return loadFirstTimeSenders(inbox, account, now).catch((error: unknown) => {
    console.error('First-time sender check failed', errorMessage(error));
    return NO_FIRST_TIME_SENDERS;
  });
};

const ledgerEntry = (account: string, ruleId: string, plan: EmailPlan, at: number, messageId = plan.email.id): LedgerEntry => ({
  key: ledgerKey(account, ruleId, messageId),
  account,
  ruleId,
  messageId,
  sentAt: new Date(plan.email.date).getTime() || at,
  at,
});

const pruneLedger = async (entries: LedgerEntry[], now: number): Promise<void> => {
  const cutoff = now - LEDGER_RETENTION_MS;
  const stale = entries.filter((entry) => entry.at < cutoff && entry.sentAt < cutoff).map((entry) => entry.key);
  if (stale.length > 0) await deleteLedger(stale);
};

const pruneHistory = async (account: string): Promise<void> => {
  const history = await listHistory(account);
  if (history.length > HISTORY_LIMIT) await deleteHistory(history.slice(HISTORY_LIMIT).map((entry) => entry.id));
};

const movedLedger = (account: string, plan: EmailPlan, entry: HistoryEntry): LedgerEntry[] => {
  if (entry.messageId === plan.email.id) return [];
  const ruleIds = entry.draftId ? [...plan.ruleIds, DRAFTED_ID] : plan.ruleIds;
  return ruleIds.map((ruleId) => ledgerEntry(account, ruleId, plan, entry.at, entry.messageId));
};

const createLabelResolver = (labels: MailProvider['labels']): ((name: string) => Promise<string>) => {
  const cache = new Map<string, string>();
  return async (name) => {
    const known = cache.get(foldText(name));
    if (known) return known;
    const id = await labels.ensure(name);
    cache.set(foldText(name), id);
    return id;
  };
};

const applyPlan = async (
  provider: MailProvider,
  account: string,
  plan: EmailPlan,
  resolveLabel: (name: string) => Promise<string>,
  voice: DraftVoice
): Promise<HistoryEntry> => {
  const at = Date.now();
  const email = findInInbox(plan.email.id) ?? plan.email;
  const entry: HistoryEntry = {
    id: crypto.randomUUID(),
    account,
    at,
    messageId: email.id,
    subject: email.subject.slice(0, SUMMARY_TEXT_CHARS),
    from: senderLabel(email.from).slice(0, SUMMARY_TEXT_CHARS),
    ruleNames: plan.ruleNames,
    added: [],
    removed: [],
    addedNames: [],
    snoozedUntil: null,
    draftId: null,
    error: null,
    undoneAt: null,
  };
  const problems: string[] = [];

  if (plan.draft) {
    try {
      entry.draftId = await createReplyDraft(provider, email, account, plan.draft.instruction, voice);
      await addLedger([ledgerEntry(account, DRAFTED_ID, plan, at)]);
    } catch (error) {
      problems.push(`Draft failed: ${errorMessage(error)}`);
    }
  }

  const labelNames = plan.labels.map(fullLabelName);
  if (entry.draftId) labelNames.push(AI_DRAFT_LABEL);
  const added: string[] = [];
  for (const name of labelNames) {
    const id = await resolveLabel(name);
    if (!email.labels.includes(id) && !added.includes(id)) {
      added.push(id);
      entry.addedNames.push(name);
    }
  }
  if (plan.star && !email.labels.includes(SYSTEM_LABEL.starred)) added.push(SYSTEM_LABEL.starred);
  const removed: string[] = [
    ...(plan.archive && email.labels.includes(SYSTEM_LABEL.inbox) ? [SYSTEM_LABEL.inbox] : []),
    ...(plan.markRead && email.labels.includes(SYSTEM_LABEL.unread) ? [SYSTEM_LABEL.unread] : []),
  ];

  if (added.length > 0 || removed.length > 0) {
    entry.messageId = resolveModified(await provider.writer.modify([email.id], { add: added, remove: removed }), email.id);
    entry.added = added;
    entry.removed = removed;
    applyLocalChange(email.id, added, removed);
  }

  if (plan.snooze) {
    try {
      const updated = {
        ...email,
        id: entry.messageId,
        labels: [...email.labels.filter((label) => !removed.includes(label)), ...added],
      };
      const record = await snoozeEmail(updated, wakeAtFor(plan.snooze));
      entry.snoozedUntil = record.wakeAt;
      entry.messageId = record.id;
    } catch (error) {
      problems.push(`Snooze failed: ${errorMessage(error)}`);
    }
  }

  entry.error = problems.length > 0 ? problems.join(' ') : null;
  return entry;
};

const draftBudget = (allowDrafts: boolean): number => {
  if (!allowDrafts) return 0;
  if (resolveBackend() === 'local') return RUN_LIMITS.maxDrafts;
  return Math.min(RUN_LIMITS.maxDrafts, remainingAiCredits() ?? RUN_LIMITS.maxDrafts);
};

export const execute = async ({ voice, onlyRuleId, allowDrafts }: RunOptions): Promise<RunSummary> => {
  const summary = emptySummary();
  const account = getAccount();
  if (!account) return summary;

  const [rules, settings] = await Promise.all([listRules(account), loadSettings(account)]);
  const now = Date.now();

  const sources: PlanSource[] = rules
    .filter((rule) => (onlyRuleId ? rule.id === onlyRuleId : rule.enabled) && reservedLabelProblem(rule.rule) === null)
    .map((rule) => ({ id: rule.id, name: rule.rule.name, rule: rule.rule, since: onlyRuleId ? null : rule.enabledAt ?? now }));
  if (!onlyRuleId && settings.autoDraft) {
    sources.push({ id: AUTO_DRAFT_ID, name: AUTO_DRAFT_NAME, rule: null, since: settings.autoDraftEnabledAt ?? now });
  }

  const maxDrafts = draftBudget(allowDrafts);
  const runnable = maxDrafts > 0 ? sources : sources.filter((source) => wantsDraft(source) === null);
  if (runnable.length === 0) return summary;

  const ledgerEntries = await listLedger(account);
  await pruneLedger(ledgerEntries, now);

  await loadCategories(runnable);
  const inbox = useAppStore.getState().emails.inbox;
  const firstTimeSenders = await loadSenders(runnable, inbox, account, now);
  if (getAccount() !== account) return summary;

  const { plans, capped } = planRun({
    account,
    emails: inbox,
    sources: runnable,
    ledger: new Set(ledgerEntries.map((entry) => entry.key)),
    context: buildContext(now, undefined, firstTimeSenders),
    limits: { ...RUN_LIMITS, maxDrafts },
  });
  summary.capped = capped;
  if (plans.length === 0) return summary;

  const provider = await getMailProvider();
  const resolveLabel = createLabelResolver(provider.labels);
  const history: HistoryEntry[] = [];

  for (const plan of plans) {
    if (getAccount() !== account) break;
    try {
      const entry = await applyPlan(provider, account, plan, resolveLabel, voice);
      await addLedger([
        ...plan.ruleIds.map((ruleId) => ledgerEntry(account, ruleId, plan, entry.at)),
        ...movedLedger(account, plan, entry),
      ]);
      history.push(entry);
      summary.emails += 1;
      if (entry.error) summary.failed += 1;
    } catch (error) {
      summary.failed += 1;
      console.error('Automation failed for one email', errorMessage(error));
    }
  }

  if (history.length > 0) {
    await putHistory(history);
    await pruneHistory(account);
  }
  return summary;
};
