import type { ViewType } from '@/types/email';
import { SnoozedView } from './SnoozedView';
import { WaitingView } from './WaitingView';

export const isFlowView = (view: ViewType): view is 'waiting' | 'snoozed' => view === 'waiting' || view === 'snoozed';

export function FlowViewPanel({ view }: { view: 'waiting' | 'snoozed' }) {
  return view === 'waiting' ? <WaitingView /> : <SnoozedView />;
}
