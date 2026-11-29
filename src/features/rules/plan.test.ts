import { describe, expect, it } from 'vitest';
import type { Email } from '@/types/email';
import { ledgerKey } from './db';
import { AUTO_DRAFT_ID, AUTO_DRAFT_NAME, DRAFTED_ID, planRun, type PlanSource, type RunLimits } from './plan';
import type { Rule } from './schema';

const ACCOUNT = 'me@example.org';
const NOW = new Date(2026, 10, 27, 12).getTime();
const HOUR_MS = 60 * 60 * 1000;
const LIMITS: RunLimits = { maxActions: 40, maxDrafts: 3 };

const email = (id: string, hoursAgo = 1, overrides: Partial<Email> = {}): Email => ({
  id,
  threadId: `t-${id}`,
  snippet: '',
  subject: 'Invoice 42',
  from: { name: 'Billing', email: 'billing@acme.com' },
  to: [{ name: 'Me', email: ACCOUNT }],
  date: new Date(NOW - hoursAgo * HOUR_MS),
  body: '',
  isUnread: true,
  labels: ['INBOX', 'UNREAD'],
  ...overrides,
});

const rule = (actions: Rule['actions']): Rule => ({
  name: 'Invoices',
  match: 'all',
  conditions: [{ field: 'subject', value: 'invoice' }],
  actions,
});

const source = (id: string, actions: Rule['actions'], since: number | null = null): PlanSource => ({
  id,
  name: id,
  rule: rule(actions),
  since,
});

const plan = (emails: Email[], sources: PlanSource[], overrides: { ledger?: string[]; limits?: RunLimits; needsReply?: boolean } = {}) =>
  planRun({
    account: ACCOUNT,
    emails,
    sources,
    ledger: new Set(overrides.ledger ?? []),
    context: { now: NOW, categoryOf: () => (overrides.needsReply ? 'needs-reply' : null) },
    limits: overrides.limits ?? LIMITS,
  });

describe('planRun', () => {
  it('skips an email a rule already handled, but not for other rules', () => {
    const { plans } = plan(
      [email('m1')],
      [source('r1', [{ type: 'star' }]), source('r2', [{ type: 'markRead' }])],
      { ledger: [ledgerKey(ACCOUNT, 'r1', 'm1')] }
    );
    expect(plans.map((item) => [item.ruleIds, item.star, item.markRead])).toEqual([[['r2'], false, true]]);
  });

  it('only acts on mail dated after the rule was turned on', () => {
    const enabledAt = NOW - 2 * HOUR_MS;
    const { plans } = plan([email('new', 1), email('old', 5)], [source('r1', [{ type: 'star' }], enabledAt)]);
    expect(plans.map((item) => item.email.id)).toEqual(['new']);
  });

  it('stops at the action cap, newest first, and reports it', () => {
    const emails = [email('a', 3), email('b', 1), email('c', 2)];
    const { plans, capped } = plan(emails, [source('r1', [{ type: 'star' }, { type: 'markRead' }])], {
      limits: { maxActions: 4, maxDrafts: 3 },
    });
    expect(plans.map((item) => item.email.id)).toEqual(['b', 'c']);
    expect(capped).toBe(true);
  });

  it('caps reply drafts per run and leaves the rest for a later run', () => {
    const emails = [email('a', 1), email('b', 2)];
    const { plans, capped } = plan(emails, [source('r1', [{ type: 'draftReply', instruction: '' }])], {
      limits: { maxActions: 40, maxDrafts: 1 },
    });
    expect(plans.map((item) => item.email.id)).toEqual(['a']);
    expect(capped).toBe(true);
  });

  it('never drafts twice for the same email', () => {
    const { plans } = plan([email('m1')], [source('r1', [{ type: 'draftReply', instruction: '' }])], {
      ledger: [ledgerKey(ACCOUNT, DRAFTED_ID, 'm1')],
    });
    expect(plans.map((item) => item.draft)).toEqual([null]);
  });

  it('drops archive when another matching rule snoozes the email', () => {
    const { plans } = plan([email('m1')], [source('r1', [{ type: 'archive' }]), source('r2', [{ type: 'snooze', until: 'tomorrow' }])]);
    expect(plans.map((item) => [item.archive, item.snooze])).toEqual([[false, 'tomorrow']]);
  });

  it('auto-drafts only for Needs reply mail the user did not send', () => {
    const autoDraft: PlanSource = { id: AUTO_DRAFT_ID, name: AUTO_DRAFT_NAME, rule: null, since: null };
    const mine = email('mine', 1, { from: { name: 'Me', email: ACCOUNT } });
    const { plans } = plan([email('theirs', 2), mine], [autoDraft], { needsReply: true });
    expect(plans.map((item) => [item.email.id, item.draft])).toEqual([['theirs', { instruction: '' }]]);
  });
});
