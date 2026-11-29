import { describe, expect, it } from 'vitest';
import { VIEWS } from '@/types/email';
import { MOBILE_TABS, NAV_ITEMS } from './nav-items';

describe('nav-items', () => {
  it('lists every view once in the sidebar, in view order', () => {
    expect(NAV_ITEMS.map((item) => item.id)).toEqual([...VIEWS]);
  });

  it('builds the mobile tabs from the same entries', () => {
    expect(MOBILE_TABS.map((tab) => [tab.id, tab.shortLabel])).toEqual([
      ['inbox', 'Inbox'],
      ['sent', 'Sent'],
      ['waiting', 'Waiting'],
      ['snoozed', 'Snoozed'],
      ['cleanup', 'Cleanup'],
    ]);
    for (const tab of MOBILE_TABS) expect(NAV_ITEMS).toContainEqual(tab);
  });
});
