import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StoredRule } from './db';
import type { Rule } from './schema';

const ACCOUNT = 'me@example.org';
const saved = new Map<string, StoredRule>();

vi.mock('@/features/flow/account', () => ({
  getAccount: () => ACCOUNT,
  requireAccount: () => ACCOUNT,
}));

vi.mock('./db', () => ({
  listRules: async () => [...saved.values()],
  saveRule: async (rule: StoredRule) => {
    saved.set(rule.id, rule);
  },
  deleteRule: async (id: string) => {
    saved.delete(id);
  },
  listHistory: async () => [],
  loadSettings: async () => ({ account: ACCOUNT, autoDraft: false, autoDraftEnabledAt: null }),
  saveSettings: async () => undefined,
}));

const { useRulesStore } = await import('./store');

const rule = (name: string, label = 'Finance'): Rule => ({
  name,
  match: 'all',
  conditions: [{ field: 'subject', value: 'invoice' }],
  actions: [{ type: 'label', name: label }],
});

const original: StoredRule = {
  id: 'rule-1',
  account: ACCOUNT,
  text: 'Label invoices as Finance',
  rule: rule('Invoices'),
  enabled: true,
  enabledAt: 1_000,
  createdAt: 500,
};

describe('updateRule', () => {
  beforeEach(async () => {
    saved.clear();
    saved.set(original.id, original);
    await useRulesStore.getState().load();
  });

  it('keeps the id, on state and timestamps so the ledger still applies', async () => {
    await useRulesStore.getState().updateRule(original.id, 'Label invoices as Money', rule('Invoices', 'Money'));
    expect(useRulesStore.getState().rules).toStrictEqual([
      { ...original, text: 'Label invoices as Money', rule: rule('Invoices', 'Money') },
    ]);
  });

  it('rejects labels MailFlow manages itself', async () => {
    await expect(useRulesStore.getState().updateRule(original.id, 'x', rule('x', 'Snoozed'))).rejects.toThrow(
      'managed by MailFlow'
    );
    expect(saved.get(original.id)).toStrictEqual(original);
  });

  it('rejects a rule that no longer exists', async () => {
    await expect(useRulesStore.getState().updateRule('missing', 'x', rule('x'))).rejects.toThrow('no longer exists');
  });
});
