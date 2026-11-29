import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { useProviderCapabilities } from '@/features/mail/useProviderCapabilities';
import { supportsReplyTracking } from '@/services/mail/capabilities';
import { useReplyTrackingStore } from '../store';
import { ReplyTrackingDisclosure } from './ReplyTrackingDisclosure';

const SWITCH_ID = 'reply-tracking-switch';

export function ReplyTrackingCard() {
  const mode = useReplyTrackingStore((state) => state.mode);
  const setMode = useReplyTrackingStore((state) => state.setMode);
  const supported = supportsReplyTracking(useProviderCapabilities());

  if (!supported) return null;

  return (
    <Card role="region" aria-label="Reply tracking settings" className="grid gap-2">
      <label htmlFor={SWITCH_ID} className="flex items-center justify-between gap-3 text-sm font-medium">
        Track replies in Gmail
        <Switch id={SWITCH_ID} checked={mode === 'on'} onCheckedChange={(checked) => setMode(checked ? 'on' : 'off')} />
      </label>
      <ReplyTrackingDisclosure />
    </Card>
  );
}
