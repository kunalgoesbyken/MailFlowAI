import { BarChart3, Clock, Eraser, Hourglass, Inbox, Send, Workflow, type LucideIcon } from 'lucide-react';
import { VIEWS, type ViewType } from '@/types/email';

export type NavView = {
  id: ViewType;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  inTabBar: boolean;
  showsFilterBar: boolean;
};

type NavMeta = Omit<NavView, 'id'>;

const NAV: Record<ViewType, NavMeta> = {
  inbox: { label: 'Inbox', shortLabel: 'Inbox', icon: Inbox, inTabBar: true, showsFilterBar: true },
  sent: { label: 'Sent', shortLabel: 'Sent', icon: Send, inTabBar: true, showsFilterBar: true },
  cleanup: { label: 'Cleanup', shortLabel: 'Cleanup', icon: Eraser, inTabBar: false, showsFilterBar: false },
  waiting: { label: 'Waiting on reply', shortLabel: 'Waiting', icon: Hourglass, inTabBar: true, showsFilterBar: true },
  snoozed: { label: 'Snoozed', shortLabel: 'Snoozed', icon: Clock, inTabBar: true, showsFilterBar: true },
  insights: { label: 'Insights', shortLabel: 'Insights', icon: BarChart3, inTabBar: false, showsFilterBar: true },
  automations: { label: 'Automations', shortLabel: 'Automations', icon: Workflow, inTabBar: false, showsFilterBar: true },
};

export const NAV_VIEWS: readonly NavView[] = VIEWS.map((id) => ({ id, ...NAV[id] }));

export const TAB_BAR_VIEWS = NAV_VIEWS.filter((view) => view.inTabBar);

export const MORE_VIEWS = NAV_VIEWS.filter((view) => !view.inTabBar);

export const navView = (id: ViewType): NavView => NAV_VIEWS.find((view) => view.id === id) ?? NAV_VIEWS[0];

const BADGE_CAP = 99;

export const formatBadge = (count: number): string => (count > BADGE_CAP ? `${BADGE_CAP}+` : count.toLocaleString());
