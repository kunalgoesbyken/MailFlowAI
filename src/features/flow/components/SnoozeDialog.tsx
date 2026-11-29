import { useMemo, useState } from 'react';
import dayjs from 'dayjs';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { useFlowStore } from '../flow-store';
import { findEmail } from '../selection';
import { snoozeEmail, unsnoozeNow } from '../snooze';
import { formatWhen, getSnoozePresets } from '../snooze-times';

const DEFAULT_TIME = '08:00';

const combine = (day: Date, time: string): Date | null => {
  const [hours, minutes] = time.split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  return dayjs(day).hour(hours).minute(minutes).second(0).millisecond(0).toDate();
};

function SnoozeBody({ email }: { email: Email }) {
  const closeOverlay = useFlowStore((state) => state.closeOverlay);
  const presets = useMemo(() => getSnoozePresets(), []);

  const [showCustom, setShowCustom] = useState(false);
  const [day, setDay] = useState<Date | undefined>();
  const [time, setTime] = useState(DEFAULT_TIME);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const snooze = async (wakeAt: Date) => {
    if (wakeAt.getTime() <= Date.now()) {
      setError('Pick a time in the future');
      return;
    }

    setBusy(true);
    try {
      const record = await snoozeEmail(email, wakeAt);
      const state = useAppStore.getState();
      if (state.selectedEmailId === email.id) state.setSelectedEmailId(null);
      closeOverlay();
      toast(`Snoozed until ${formatWhen(wakeAt)}`, {
        action: {
          label: 'Undo',
          onClick: () => unsnoozeNow(record).catch(() => toast.error('Could not undo the snooze')),
        },
      });
    } catch (snoozeError) {
      setError(snoozeError instanceof Error ? snoozeError.message : 'Could not snooze this email');
      setBusy(false);
    }
  };

  const customAt = day ? combine(day, time) : null;

  return (
    <>
      <ul aria-label="Snooze until" className="flex flex-col gap-1">
        {presets.map((preset) => (
          <li key={preset.id}>
            <Button variant="ghost" className="w-full justify-between" disabled={busy} onClick={() => void snooze(preset.at)}>
              {preset.label}
              <span className="text-xs font-normal text-neutral-500">{formatWhen(preset.at)}</span>
            </Button>
          </li>
        ))}
        <li>
          <Button
            variant="ghost"
            className="w-full justify-start"
            aria-expanded={showCustom}
            disabled={busy}
            onClick={() => setShowCustom((value) => !value)}
          >
            Pick date and time
          </Button>
        </li>
      </ul>

      {showCustom && (
        <div className="flex flex-col items-center gap-2">
          <Calendar
            mode="single"
            selected={day}
            onSelect={setDay}
            disabled={{ before: new Date() }}
            classNames={{ root: 'w-72' }}
          />
          <label className="flex items-center gap-2 text-sm">
            Time
            <Input type="time" value={time} onChange={(event) => setTime(event.target.value)} className="w-32" />
          </label>
          <Button disabled={busy || !customAt} onClick={() => customAt && void snooze(customAt)}>
            {customAt ? `Snooze until ${formatWhen(customAt)}` : 'Pick a day'}
          </Button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-error-ink">
          {error}
        </p>
      )}

      <p className="text-xs text-neutral-500">
        There is no server, so snoozed mail comes back when MailFlow is open at or after the wake time. Wake times are stored in this
        browser only. Until then the message sits under the Gmail label {'"MailFlow/Snoozed"'}.
      </p>
    </>
  );
}

export function SnoozeDialog() {
  const isOpen = useFlowStore((state) => state.overlay === 'snooze');
  const emailId = useFlowStore((state) => state.snoozeEmailId);
  const closeOverlay = useFlowStore((state) => state.closeOverlay);
  const email = emailId ? findEmail(emailId) : null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && closeOverlay()}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Snooze</DialogTitle>
          <DialogDescription className="truncate">{email?.subject || 'Choose when this email should come back.'}</DialogDescription>
        </DialogHeader>
        {isOpen && email && <SnoozeBody key={email.id} email={email} />}
      </DialogContent>
    </Dialog>
  );
}
