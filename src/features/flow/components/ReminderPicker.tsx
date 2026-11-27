import { useFlowStore } from '../flow-store';
import { REMINDER_DAY_OPTIONS } from '../reminders';

export function ReminderPicker() {
  const remindInDays = useFlowStore((state) => state.remindInDays);
  const setRemindInDays = useFlowStore((state) => state.setRemindInDays);

  return (
    <select
      aria-label="Remind me if no reply"
      title="Reminders are kept in this browser and checked while MailFlow is open"
      value={remindInDays ?? ''}
      onChange={(event) => setRemindInDays(event.target.value ? Number(event.target.value) : null)}
      className="h-8 rounded-md border border-neutral-200 bg-transparent px-2 text-xs dark:border-neutral-800 dark:bg-neutral-950"
    >
      <option value="">No reminder</option>
      {REMINDER_DAY_OPTIONS.map((days) => (
        <option key={days} value={days}>
          Remind if no reply in {days} {days === 1 ? 'day' : 'days'}
        </option>
      ))}
    </select>
  );
}
