import { BarChart3, Clock, Eraser, Hourglass, Inbox, Send, Workflow, type LucideIcon } from 'lucide-react';
import { VIEWS, type ViewType } from '@/types/email';

export type NavItem = {
  id: ViewType;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
};

const NAV: Record<ViewType, Omit<NavItem, 'id'>> = {
  inbox: { label: 'Inbox', shortLabel: 'Inbox', icon: Inbox },
  sent: { label: 'Sent', shortLabel: 'Sent', icon: Send },
  cleanup: { label: 'Cleanup', shortLabel: 'Cleanup', icon: Eraser },
  waiting: { label: 'Waiting on reply', shortLabel: 'Waiting', icon: Hourglass },
  snoozed: { label: 'Snoozed', shortLabel: 'Snoozed', icon: Clock },
  insights: { label: 'Insights', shortLabel: 'Insights', icon: BarChart3 },
  automations: { label: 'Automations', shortLabel: 'Automations', icon: Workflow },
};

const MOBILE_TAB_ORDER: readonly ViewType[] = ['inbox', 'sent', 'waiting', 'snoozed', 'cleanup'];

const toItem = (id: ViewType): NavItem => ({ id, ...NAV[id] });

export const NAV_ITEMS: readonly NavItem[] = VIEWS.map(toItem);

export const MOBILE_TABS: readonly NavItem[] = MOBILE_TAB_ORDER.map(toItem);
