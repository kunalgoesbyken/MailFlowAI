import { z } from 'zod';
import { snippetSchema, useSnippetsStore } from '@/features/flow/snippets-store';
import { listReminders, replaceReminders, reminderSchema } from '@/features/flow/reminder-store';
import { listSnoozed, replaceSnoozed, snoozedRecordSchema } from '@/features/flow/snooze-store';
import {
  historyEntrySchema,
  ledgerEntrySchema,
  listHistory,
  listLedger,
  listRules,
  loadSettings,
  replaceHistory,
  replaceLedger,
  replaceRules,
  ruleSettingsSchema,
  saveSettings,
  storedRuleSchema,
} from '@/features/rules/db';
import { useRulesStore } from '@/features/rules/store';
import { REPLY_TRACKING_MODES, useReplyTrackingStore } from '@/features/replies/store';
import { reservedLabelProblem } from '@/features/rules/labels';
import { TRIAGE_MODES, useTriageStore } from '@/features/triage/store';
import { readStoredVoice, storedVoiceSchema, writeStoredVoice } from '@/features/voice/store';

export type RestoreMode = 'replace' | 'merge';

export type SyncSection = {
  key: string;
  read: (account: string) => Promise<unknown>;
  restore: (account: string, incoming: unknown, mode: RestoreMode) => Promise<boolean>;
  isEmpty: (value: unknown) => boolean;
};

type SectionDefinition<T> = {
  key: string;
  schema: z.ZodType<T, z.ZodTypeDef, unknown>;
  empty: T;
  read: (account: string) => Promise<T>;
  write: (account: string, value: T) => Promise<void>;
  merge: (local: T, incoming: T) => T;
  refresh?: () => Promise<unknown>;
};

const sameValue = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

const defineSection = <T>(definition: SectionDefinition<T>): SyncSection => ({
  key: definition.key,
  read: (account) => definition.read(account),
  isEmpty: (value) => sameValue(value, definition.empty),
  restore: async (account, incoming, mode) => {
    const parsed = definition.schema.safeParse(incoming);
    if (!parsed.success) return false;
    const value = mode === 'merge' ? definition.merge(await definition.read(account), parsed.data) : parsed.data;
    await definition.write(account, value);
    await definition.refresh?.();
    return true;
  },
});

const union = <T>(local: T[], incoming: T[], idOf: (item: T) => string): T[] => [
  ...new Map([...local, ...incoming].map((item) => [idOf(item), item])).values(),
];

const incomingUnlessEmpty =
  <T>(empty: T) =>
  (local: T, incoming: T): T =>
    sameValue(incoming, empty) ? local : incoming;

const sortedBy = <T>(items: T[], idOf: (item: T) => string): T[] => [...items].sort((a, b) => idOf(a).localeCompare(idOf(b)));

const withoutAccount = <T extends { account: string }>(item: T): Omit<T, 'account'> => {
  const { account, ...rest } = item;
  return rest;
};

const owned = <T extends object>(account: string, items: T[]): (T & { account: string })[] =>
  items.map((item) => ({ ...item, account }));

const idOf = (item: { id: string }): string => item.id;

const ruleSchemas = {
  rule: storedRuleSchema.omit({ account: true }),
  ledger: ledgerEntrySchema.omit({ account: true }),
  history: historyEntrySchema.omit({ account: true }),
  settings: ruleSettingsSchema.omit({ account: true }),
  snoozed: snoozedRecordSchema.omit({ account: true }),
  reminder: reminderSchema.omit({ account: true }),
};

const triageSchema = z.object({ mode: z.enum(TRIAGE_MODES), lastDigestAt: z.number().nullable() });
const replyTrackingSchema = z.object({ mode: z.enum(REPLY_TRACKING_MODES) });
const voiceSchema = storedVoiceSchema.nullable();

type RuleSettingsBody = z.infer<typeof ruleSchemas.settings>;
type Triage = z.infer<typeof triageSchema>;
type ReplyTracking = z.infer<typeof replyTrackingSchema>;
type Voice = z.infer<typeof voiceSchema>;

const DEFAULT_RULE_SETTINGS: RuleSettingsBody = { autoDraft: false, autoDraftEnabledAt: null };
const DEFAULT_TRIAGE: Triage = { mode: 'unset', lastDigestAt: null };
const DEFAULT_REPLY_TRACKING: ReplyTracking = { mode: 'unset' };
const reloadRules = (): Promise<void> => useRulesStore.getState().load();

export const SECTIONS: readonly SyncSection[] = [
  defineSection({
    key: 'snippets',
    schema: z.array(snippetSchema),
    empty: [],
    read: async () => sortedBy(useSnippetsStore.getState().snippets, idOf),
    write: async (_account, snippets) => {
      useSnippetsStore.setState({ snippets });
    },
    merge: (local, incoming) => union(local, incoming, idOf),
  }),
  defineSection({
    key: 'voice',
    schema: voiceSchema,
    empty: null,
    read: readStoredVoice,
    write: async (_account, voice) => writeStoredVoice(voice),
    merge: incomingUnlessEmpty<Voice>(null),
  }),
  defineSection({
    key: 'triage',
    schema: triageSchema,
    empty: DEFAULT_TRIAGE,
    read: async () => {
      await useTriageStore.persist.rehydrate();
      const { mode, lastDigestAt } = useTriageStore.getState();
      return { mode, lastDigestAt };
    },
    write: async (_account, triage) => {
      useTriageStore.setState(triage);
    },
    merge: incomingUnlessEmpty(DEFAULT_TRIAGE),
  }),
  defineSection({
    key: 'replyTracking',
    schema: replyTrackingSchema,
    empty: DEFAULT_REPLY_TRACKING,
    read: async () => {
      await useReplyTrackingStore.persist.rehydrate();
      return { mode: useReplyTrackingStore.getState().mode };
    },
    write: async (_account, { mode }) => {
      useReplyTrackingStore.setState({ mode });
    },
    merge: incomingUnlessEmpty(DEFAULT_REPLY_TRACKING),
  }),
  defineSection({
    key: 'rules',
    schema: z.array(ruleSchemas.rule),
    empty: [],
    read: async (account) => sortedBy((await listRules(account)).map(withoutAccount), idOf),
    write: (account, rules) => replaceRules(account, owned(account, rules.filter((item) => reservedLabelProblem(item.rule) === null))),
    merge: (local, incoming) => union(local, incoming, idOf),
    refresh: reloadRules,
  }),
  defineSection({
    key: 'ruleSettings',
    schema: ruleSchemas.settings,
    empty: DEFAULT_RULE_SETTINGS,
    read: async (account) => withoutAccount(await loadSettings(account)),
    write: (account, settings) => saveSettings({ ...settings, account }),
    merge: incomingUnlessEmpty(DEFAULT_RULE_SETTINGS),
    refresh: reloadRules,
  }),
  defineSection({
    key: 'ledger',
    schema: z.array(ruleSchemas.ledger),
    empty: [],
    read: async (account) => sortedBy((await listLedger(account)).map(withoutAccount), (entry) => entry.key),
    write: (account, entries) => replaceLedger(account, owned(account, entries)),
    merge: (local, incoming) => union(local, incoming, (entry) => entry.key),
  }),
  defineSection({
    key: 'history',
    schema: z.array(ruleSchemas.history),
    empty: [],
    read: async (account) => sortedBy((await listHistory(account)).map(withoutAccount), idOf),
    write: (account, entries) => replaceHistory(account, owned(account, entries)),
    merge: (local, incoming) => union(local, incoming, idOf),
    refresh: reloadRules,
  }),
  defineSection({
    key: 'snoozed',
    schema: z.array(ruleSchemas.snoozed),
    empty: [],
    read: async (account) => sortedBy((await listSnoozed(account)).map(withoutAccount), idOf),
    write: (account, records) => replaceSnoozed(account, owned(account, records)),
    merge: (local, incoming) => union(local, incoming, idOf),
  }),
  defineSection({
    key: 'reminders',
    schema: z.array(ruleSchemas.reminder),
    empty: [],
    read: async (account) => sortedBy((await listReminders(account)).map(withoutAccount), (reminder) => reminder.threadId),
    write: (account, reminders) => replaceReminders(account, owned(account, reminders)),
    merge: (local, incoming) => union(local, incoming, (reminder) => reminder.threadId),
  }),
];
