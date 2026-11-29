import type { ComponentType } from 'react';
import { BarChart3, Clock, Eraser, Hourglass, Inbox, Send, Workflow, type LucideIcon } from 'lucide-react';
import type { ViewType } from '@/types/email';
import { CleanupScreen } from '@/features/cleanup/components/CleanupScreen';
import { WaitingView } from '@/features/flow/components/WaitingView';
import { SnoozedView } from '@/features/flow/components/SnoozedView';
import { InsightsView } from '@/features/insights/components/InsightsView';
import { AutomationsView } from '@/features/rules/components/AutomationsView';

type NavMeta = {
  id: ViewType;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  inTabBar: boolean;
  showsFilterBar: boolean;
};

export type NavView = NavMeta & ({ kind: 'mailbox' } | { kind: 'panel'; Panel: ComponentType });

export const NAV_VIEWS: readonly NavView[] = [
  { id: 'inbox', label: 'Inbox', shortLabel: 'Inbox', icon: Inbox, inTabBar: true, showsFilterBar: true, kind: 'mailbox' },
  { id: 'sent', label: 'Sent', shortLabel: 'Sent', icon: Send, inTabBar: true, showsFilterBar: true, kind: 'mailbox' },
  {
    id: 'cleanup',
    label: 'Cleanup',
    shortLabel: 'Cleanup',
    icon: Eraser,
    inTabBar: false,
    showsFilterBar: false,
    kind: 'panel',
    Panel: CleanupScreen,
  },
  {
    id: 'waiting',
    label: 'Waiting on reply',
    shortLabel: 'Waiting',
    icon: Hourglass,
    inTabBar: true,
    showsFilterBar: true,
    kind: 'panel',
    Panel: WaitingView,
  },
  { id: 'snoozed', label: 'Snoozed', shortLabel: 'Snoozed', icon: Clock, inTabBar: true, showsFilterBar: true, kind: 'panel', Panel: SnoozedView },
  {
    id: 'insights',
    label: 'Insights',
    shortLabel: 'Insights',
    icon: BarChart3,
    inTabBar: false,
    showsFilterBar: true,
    kind: 'panel',
    Panel: InsightsView,
  },
  {
    id: 'automations',
    label: 'Automations',
    shortLabel: 'Automations',
    icon: Workflow,
    inTabBar: false,
    showsFilterBar: true,
    kind: 'panel',
    Panel: AutomationsView,
  },
];

export const TAB_BAR_VIEWS = NAV_VIEWS.filter((view) => view.inTabBar);

export const MORE_VIEWS = NAV_VIEWS.filter((view) => !view.inTabBar);

const FALLBACK_VIEW = NAV_VIEWS[0];

export const navView = (id: ViewType): NavView => NAV_VIEWS.find((view) => view.id === id) ?? FALLBACK_VIEW;

const BADGE_CAP = 99;

export const formatBadge = (count: number): string => (count > BADGE_CAP ? `${BADGE_CAP}+` : count.toLocaleString());
