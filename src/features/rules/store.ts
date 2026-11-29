import { create } from 'zustand';
import { getAccount, requireAccount } from '@/features/flow/account';
import {
  deleteRule,
  listHistory,
  listRules,
  loadSettings,
  saveRule,
  saveSettings,
  type HistoryEntry,
  type RuleSettings,
  type StoredRule,
} from './db';
import { reservedLabelProblem } from './labels';
import { RULE_LIMITS, type Rule } from './schema';

export type RunSummary = {
  at: number;
  emails: number;
  failed: number;
  capped: boolean;
};

type RulesState = {
  account: string | null;
  loaded: boolean;
  loadError: boolean;
  rules: StoredRule[];
  settings: RuleSettings | null;
  history: HistoryEntry[];
  running: boolean;
  lastRun: RunSummary | null;
};

type RulesActions = {
  load: () => Promise<void>;
  refreshHistory: () => Promise<void>;
  setRunning: (running: boolean) => void;
  setLastRun: (summary: RunSummary) => void;
  addRule: (text: string, rule: Rule, enabled: boolean) => Promise<void>;
  updateRule: (id: string, text: string, rule: Rule) => Promise<void>;
  setEnabled: (id: string, enabled: boolean) => Promise<void>;
  removeRule: (id: string) => Promise<void>;
  setAutoDraft: (enabled: boolean) => Promise<void>;
};

const initial: RulesState = {
  account: null,
  loaded: false,
  loadError: false,
  rules: [],
  settings: null,
  history: [],
  running: false,
  lastRun: null,
};

const assertUsable = (rule: Rule): void => {
  const problem = reservedLabelProblem(rule);
  if (problem) throw new Error(problem);
};

export const useRulesStore = create<RulesState & RulesActions>()((set, get) => {
  const ownedRule = (id: string): StoredRule => {
    const rule = get().rules.find((item) => item.id === id && item.account === requireAccount());
    if (!rule) throw new Error('That rule no longer exists');
    return rule;
  };

  const reloadRules = async (account: string): Promise<void> => {
    const rules = await listRules(account);
    if (getAccount() === account) set({ rules });
  };

  return {
    ...initial,

    load: async () => {
      const account = getAccount();
      if (!account) {
        set(initial);
        return;
      }
      if (get().account !== account) set({ ...initial, account });
      try {
        const [rules, settings, history] = await Promise.all([listRules(account), loadSettings(account), listHistory(account)]);
        if (getAccount() === account) set({ rules, settings, history, loaded: true, loadError: false });
      } catch (error) {
        console.error('Failed to load automations', error);
        if (getAccount() === account) set({ loaded: true, loadError: true });
      }
    },

    refreshHistory: async () => {
      const account = getAccount();
      if (!account) return;
      const history = await listHistory(account);
      if (getAccount() === account) set({ history });
    },

    setRunning: (running) => set({ running }),
    setLastRun: (lastRun) => set({ lastRun }),

    addRule: async (text, rule, enabled) => {
      const account = requireAccount();
      assertUsable(rule);
      if (get().rules.length >= RULE_LIMITS.maxRules) throw new Error(`You can keep up to ${RULE_LIMITS.maxRules} rules`);
      const now = Date.now();
      await saveRule({
        id: crypto.randomUUID(),
        account,
        text,
        rule,
        enabled,
        enabledAt: enabled ? now : null,
        createdAt: now,
      });
      await reloadRules(account);
    },

    updateRule: async (id, text, rule) => {
      const stored = ownedRule(id);
      assertUsable(rule);
      await saveRule({ ...stored, text, rule });
      await reloadRules(stored.account);
    },

    setEnabled: async (id, enabled) => {
      const rule = ownedRule(id);
      if (rule.enabled === enabled) return;
      await saveRule({ ...rule, enabled, enabledAt: enabled ? Date.now() : null });
      await reloadRules(rule.account);
    },

    removeRule: async (id) => {
      const rule = ownedRule(id);
      await deleteRule(rule.id);
      await reloadRules(rule.account);
    },

    setAutoDraft: async (enabled) => {
      const account = requireAccount();
      const current = get().settings ?? (await loadSettings(account));
      if (current.autoDraft === enabled) return;
      const settings: RuleSettings = { ...current, account, autoDraft: enabled, autoDraftEnabledAt: enabled ? Date.now() : null };
      await saveSettings(settings);
      if (getAccount() === account) set({ settings });
    },
  };
});
