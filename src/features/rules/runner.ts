import type { GmailService } from '@/services/gmail';
import { useAppStore } from '@/store';
import { getAccount, requireAccount } from '@/features/flow/account';
import { getMailService } from '@/features/flow/mail-service';
import { listSnoozed } from '@/features/flow/snooze-store';
import { snoozeEmail, unsnoozeNow } from '@/features/flow/snooze';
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
import { applyLocalChange, findInInbox, restoreToInbox } from './inbox-sync';
import { AI_DRAFT_LABEL, INBOX_LABEL, STARRED_LABEL, UNREAD_LABEL } from './labels';
import { usesCategory, type MatchContext } from './match';
import {
  AUTO_DRAFT_ID,
  AUTO_DRAFT_NAME,
  DRAFTED_ID,
  LEDGER_RETENTION_MS,
  planRun,
  type EmailPlan,
  type PlanSource,
  type RunLimits,
} from './plan';
import { fullLabelName, type SnoozeUntil } from './schema';
import { useRulesStore, type RunSummary } from './store';

export const RUN_LIMITS: RunLimits = { maxActions: 40, maxDrafts: 3 };
export const RUN_INTERVAL_MS = 3 * 60 * 1000;

const HISTORY_LIMIT = 200;
const LOCK_NAME = 'mailflow-automations';
const SUMMARY_TEXT_CHARS = 200;

type RunOptions = { voice: DraftVoice; onlyRuleId?: string };

const emptySummary = (): RunSummary => ({ at: Date.now(), emails: 0, failed: 0, capped: false });

const wakeAtFor = (until: SnoozeUntil): Date => {
  const presets = getSnoozePresets();
  const preset = presets.find((item) => item.id === until) ?? presets.find((item) => item.id === 'tomorrow');
  if (!preset) throw new Error('No snooze time is available');
  return preset.at;
};

export const buildContext = (now: number, labelIndex: LabelIndex = useTriageStore.getState().labelIndex): MatchContext => ({
  now,
  categoryOf: (email) => categoryOf(email.labels, labelIndex),
});

const loadCategories = async (sources: PlanSource[]): Promise<void> => {
  if (!sources.some((source) => !source.rule || usesCategory(source.rule))) return;
  await labelService.load().catch((error: unknown) => console.error('Automation labels failed to load', errorMessage(error)));
};

const ledgerEntry = (account: string, ruleId: string, plan: EmailPlan, at: number): LedgerEntry => ({
  key: ledgerKey(account, ruleId, plan.email.id),
  account,
  ruleId,
  messageId: plan.email.id,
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

const createLabelResolver = (gmail: GmailService): ((name: string) => Promise<string>) => {
  const cache = new Map<string, string>();
  return async (name) => {
    const known = cache.get(name.toLowerCase());
    if (known) return known;
    const id = await gmail.ensureLabel(name);
    cache.set(name.toLowerCase(), id);
    return id;
  };
};

const applyPlan = async (
  gmail: GmailService,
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
    from: (email.from.name || email.from.email).slice(0, SUMMARY_TEXT_CHARS),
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
      entry.draftId = await createReplyDraft(gmail, email, account, plan.draft.instruction, voice);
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
  if (plan.star && !email.labels.includes(STARRED_LABEL)) added.push(STARRED_LABEL);
  const removed = [
    ...(plan.archive && email.labels.includes(INBOX_LABEL) ? [INBOX_LABEL] : []),
    ...(plan.markRead && email.labels.includes(UNREAD_LABEL) ? [UNREAD_LABEL] : []),
  ];

  if (added.length > 0 || removed.length > 0) {
    await gmail.modifyMessage(email.id, added, removed);
    entry.added = added;
    entry.removed = removed;
    applyLocalChange(email.id, added, removed);
  }

  if (plan.snooze) {
    try {
      const updated = { ...email, labels: [...email.labels.filter((label) => !removed.includes(label)), ...added] };
      entry.snoozedUntil = (await snoozeEmail(updated, wakeAtFor(plan.snooze))).wakeAt;
    } catch (error) {
      problems.push(`Snooze failed: ${errorMessage(error)}`);
    }
  }

  entry.error = problems.length > 0 ? problems.join(' ') : null;
  return entry;
};

const execute = async ({ voice, onlyRuleId }: RunOptions): Promise<RunSummary> => {
  const summary = emptySummary();
  const account = getAccount();
  if (!account) return summary;

  const [rules, settings] = await Promise.all([listRules(account), loadSettings(account)]);
  const now = Date.now();

  const sources: PlanSource[] = rules
    .filter((rule) => (onlyRuleId ? rule.id === onlyRuleId : rule.enabled))
    .map((rule) => ({ id: rule.id, name: rule.rule.name, rule: rule.rule, since: onlyRuleId ? null : rule.enabledAt ?? now }));
  if (!onlyRuleId && settings.autoDraft) {
    sources.push({ id: AUTO_DRAFT_ID, name: AUTO_DRAFT_NAME, rule: null, since: settings.autoDraftEnabledAt ?? now });
  }

  if (sources.length === 0) return summary;

  const ledgerEntries = await listLedger(account);
  await pruneLedger(ledgerEntries, now);

  await loadCategories(sources);
  if (getAccount() !== account) return summary;

  const { plans, capped } = planRun({
    account,
    emails: useAppStore.getState().emails.inbox,
    sources,
    ledger: new Set(ledgerEntries.map((entry) => entry.key)),
    context: buildContext(now),
    limits: RUN_LIMITS,
  });
  summary.capped = capped;
  if (plans.length === 0) return summary;

  const gmail = await getMailService();
  const resolveLabel = createLabelResolver(gmail);
  const history: HistoryEntry[] = [];

  for (const plan of plans) {
    if (getAccount() !== account) break;
    try {
      const entry = await applyPlan(gmail, account, plan, resolveLabel, voice);
      await addLedger(plan.ruleIds.map((ruleId) => ledgerEntry(account, ruleId, plan, entry.at)));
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

const withLock = async (task: () => Promise<RunSummary>, wait: boolean): Promise<RunSummary> => {
  if (typeof navigator === 'undefined' || !navigator.locks) return task();
  const result = await navigator.locks.request(LOCK_NAME, { ifAvailable: !wait }, (lock) => (lock ? task() : null));
  return result ?? emptySummary();
};

let queue: Promise<unknown> = Promise.resolve();
let pendingScheduled: Promise<RunSummary> | null = null;

const report = async (task: () => Promise<RunSummary>): Promise<RunSummary> => {
  const store = useRulesStore.getState();
  store.setRunning(true);
  try {
    const summary = await task();
    store.setLastRun(summary);
    await store.refreshHistory();
    return summary;
  } finally {
    store.setRunning(false);
  }
};

const enqueue = (task: () => Promise<RunSummary>): Promise<RunSummary> => {
  const next = queue.then(task, task);
  queue = next.catch(() => undefined);
  return next;
};

export const runAutomations = (voice: DraftVoice): Promise<RunSummary> => {
  pendingScheduled ??= enqueue(() => {
    pendingScheduled = null;
    return report(() => withLock(() => execute({ voice }), false));
  });
  return pendingScheduled;
};

export const applyRuleNow = (ruleId: string, voice: DraftVoice): Promise<RunSummary> =>
  enqueue(() => report(() => withLock(() => execute({ voice, onlyRuleId: ruleId }), true)));

export const undoHistoryEntry = async (entry: HistoryEntry): Promise<void> => {
  const account = requireAccount();
  if (entry.account !== account || entry.undoneAt !== null) return;
  const gmail = await getMailService();

  if (entry.snoozedUntil !== null) {
    const record = (await listSnoozed(account)).find((item) => item.id === entry.messageId);
    if (record) await unsnoozeNow(record);
  }
  if (entry.added.length > 0 || entry.removed.length > 0) {
    await gmail.modifyMessage(entry.messageId, entry.removed, entry.added);
  }
  if (entry.removed.includes(INBOX_LABEL)) await restoreToInbox(gmail, entry.messageId);
  else applyLocalChange(entry.messageId, entry.removed, entry.added);

  await putHistory([{ ...entry, undoneAt: Date.now() }]);
  await useRulesStore.getState().refreshHistory();
};
