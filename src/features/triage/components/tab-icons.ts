import { Calendar, Inbox, Info, Newspaper, Receipt, Reply, Tag, Users, type LucideIcon } from 'lucide-react';
import type { TriageTab } from '../store';

export const TAB_ICONS: Record<TriageTab, LucideIcon> = {
  all: Inbox,
  'needs-reply': Reply,
  fyi: Info,
  newsletter: Newspaper,
  receipt: Receipt,
  promo: Tag,
  social: Users,
  calendar: Calendar,
};
