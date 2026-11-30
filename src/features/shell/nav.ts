import {
  BarChart3,
  Bookmark,
  Clock,
  Eraser,
  FileText,
  Hourglass,
  Inbox,
  Mails,
  Send,
  ShieldAlert,
  Star,
  Trash2,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import { formatCount } from '@/lib/format';
import { FOLDER_META, isFolderSupported } from '@/features/mail/folders';
import type { ProviderCapabilities } from '@/services/mail/capabilities';
import { VIEWS, isFolder, type ViewType } from '@/types/email';

export type NavGroup = 'mail' | 'more' | 'tools';

export type NavView = {
  id: ViewType;
  label: string;
  icon: LucideIcon;
  showsFilterBar: boolean;
  group: NavGroup;
};

type NavMeta = Omit<NavView, 'id' | 'label'> & { label?: string };

const NAV: Record<ViewType, NavMeta> = {
  inbox: { icon: Inbox, showsFilterBar: true, group: 'mail' },
  starred: { icon: Star, showsFilterBar: true, group: 'mail' },
  snoozed: { label: 'Snoozed', icon: Clock, showsFilterBar: true, group: 'mail' },
  sent: { icon: Send, showsFilterBar: true, group: 'mail' },
  drafts: { icon: FileText, showsFilterBar: true, group: 'mail' },
  important: { icon: Bookmark, showsFilterBar: true, group: 'more' },
  all: { icon: Mails, showsFilterBar: true, group: 'more' },
  spam: { icon: ShieldAlert, showsFilterBar: true, group: 'more' },
  trash: { icon: Trash2, showsFilterBar: true, group: 'more' },
  waiting: { label: 'Waiting on reply', icon: Hourglass, showsFilterBar: true, group: 'tools' },
  cleanup: { label: 'Cleanup', icon: Eraser, showsFilterBar: false, group: 'tools' },
  insights: { label: 'Insights', icon: BarChart3, showsFilterBar: true, group: 'tools' },
  automations: { label: 'Automations', icon: Workflow, showsFilterBar: true, group: 'tools' },
};

const labelOf = (id: ViewType, meta: NavMeta): string => meta.label ?? (isFolder(id) ? FOLDER_META[id].title : id);

export const NAV_VIEWS: readonly NavView[] = VIEWS.map((id) => ({ id, ...NAV[id], label: labelOf(id, NAV[id]) }));

export const navView = (id: ViewType): NavView => NAV_VIEWS.find((view) => view.id === id) ?? NAV_VIEWS[0];

export const isViewSupported = (id: ViewType, capabilities: ProviderCapabilities): boolean =>
  !isFolder(id) || isFolderSupported(id, capabilities);

export const navViewsIn = (group: NavGroup, capabilities: ProviderCapabilities): NavView[] =>
  NAV_VIEWS.filter((view) => view.group === group && isViewSupported(view.id, capabilities));

const BADGE_CAP = 99;

export const formatBadge = (count: number): string => (count > BADGE_CAP ? `${BADGE_CAP}+` : formatCount(count));
