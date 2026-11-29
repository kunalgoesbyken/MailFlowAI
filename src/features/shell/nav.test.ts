import { describe, expect, it } from 'vitest';
import { VIEWS } from '@/types/email';
import { MORE_VIEWS, NAV_VIEWS, TAB_BAR_VIEWS, formatBadge } from './nav';

describe('nav', () => {
  it('lists every view once in the sidebar, in view order', () => {
    expect(NAV_VIEWS.map((item) => item.id)).toEqual([...VIEWS]);
  });

  it('puts the mailbox and follow-up views in the mobile tab bar', () => {
    expect(TAB_BAR_VIEWS.map((tab) => [tab.id, tab.shortLabel])).toEqual([
      ['inbox', 'Inbox'],
      ['sent', 'Sent'],
      ['waiting', 'Waiting'],
      ['snoozed', 'Snoozed'],
    ]);
  });

  it('keeps every other view reachable from the More sheet', () => {
    expect(MORE_VIEWS.map((item) => item.id)).toEqual(['cleanup', 'insights', 'automations']);
    const reachable = [...TAB_BAR_VIEWS, ...MORE_VIEWS].map((item) => item.id);
    expect(reachable.sort()).toEqual([...VIEWS].sort());
  });

  it('caps large badge counts', () => {
    expect(formatBadge(7)).toBe('7');
    expect(formatBadge(120)).toBe('99+');
  });
});
