import { BarChart3, Clock, Eraser, Hourglass, Inbox, Send, Workflow, type LucideIcon } from 'lucide-react';
import { formatCount } from '@/lib/format';
import { VIEWS, type ViewType } from '@/types/email';

export type NavView = {
  id: ViewType;
  label: string;
  icon: LucideIcon;
  showsFilterBar: boolean;
};

type NavMeta = Omit<NavView, 'id'>;

const NAV: Record<ViewType, NavMeta> = {
  inbox: { label: 'Inbox', icon: Inbox, showsFilterBar: true },
  sent: { label: 'Sent', icon: Send, showsFilterBar: true },
  cleanup: { label: 'Cleanup', icon: Eraser, showsFilterBar: false },
  waiting: { label: 'Waiting on reply', icon: Hourglass, showsFilterBar: true },
  snoozed: { label: 'Snoozed', icon: Clock, showsFilterBar: true },
  insights: { label: 'Insights', icon: BarChart3, showsFilterBar: true },
  automations: { label: 'Automations', icon: Workflow, showsFilterBar: true },
};

export const NAV_VIEWS: readonly NavView[] = VIEWS.map((id) => ({ id, ...NAV[id] }));

export const navView = (id: ViewType): NavView => NAV_VIEWS.find((view) => view.id === id) ?? NAV_VIEWS[0];

const BADGE_CAP = 99;

export const formatBadge = (count: number): string => (count > BADGE_CAP ? `${BADGE_CAP}+` : formatCount(count));
