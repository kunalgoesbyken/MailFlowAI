import { describe, expect, it, vi } from 'vitest';
import { useAppStore } from '@/store';
import { useCleanupStore } from '@/features/cleanup/store';
import { clearRuleSeed, peekRuleSeed } from '@/features/rules/composer-seed';
import { runSuggestion } from './actions';
import type { Suggestion } from './types';

vi.mock('sonner', () => ({ toast: { info: vi.fn() } }));

const suggestion = (overrides: Partial<Suggestion>): Suggestion => ({
  kind: 'rule',
  title: 'title',
  reason: 'reason',
  senderEmail: 'news@shop.io',
  senderName: 'Shop',
  ...overrides,
});

describe('runSuggestion', () => {
  it('opens Automations with a rule for the sender ready to review', () => {
    runSuggestion(suggestion({ kind: 'rule' }));
    expect(useAppStore.getState().currentView).toBe('automations');
    expect(peekRuleSeed()).toContain('news@shop.io');
    clearRuleSeed();
  });

  it('opens Cleanup filtered to the sender for an unsubscribe', () => {
    runSuggestion(suggestion({ kind: 'unsubscribe' }));
    expect(useAppStore.getState().currentView).toBe('cleanup');
    expect(useCleanupStore.getState().filters.query).toBe('news@shop.io');
  });

  it('shows unread inbox mail for a snooze', () => {
    runSuggestion(suggestion({ kind: 'snooze', senderEmail: null, senderName: null }));
    expect(useAppStore.getState().currentView).toBe('inbox');
    expect(useAppStore.getState().filters.inbox).toEqual({ isUnread: true });
  });
});
