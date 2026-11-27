import { AlertOctagon, AlertTriangle, CheckCircle2, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { HEALTH_LABELS, overallStatus, type HealthCheck, type HealthStatus } from '../health';

const STATUS_STYLE: Record<HealthStatus, { icon: LucideIcon; color: string }> = {
  good: { icon: CheckCircle2, color: 'text-[#0aac23]' },
  warning: { icon: AlertTriangle, color: 'text-[#fbb315]' },
  serious: { icon: AlertOctagon, color: 'text-[#f18a59]' },
};

function StatusIcon({ status, className }: { status: HealthStatus; className?: string }) {
  const { icon: Icon, color } = STATUS_STYLE[status];
  return <Icon aria-hidden className={cn('shrink-0', color, className)} />;
}

export function HealthSummary({ checks }: { checks: HealthCheck[] }) {
  const status = overallStatus(checks);

  return (
    <section aria-labelledby="insights-health" className="rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
      <h3 id="insights-health" className="flex items-center gap-2 text-sm font-medium">
        <StatusIcon status={status} className="h-5 w-5" />
        Inbox health: {HEALTH_LABELS[status]}
      </h3>
      <ul className="mt-3 grid gap-2 @xl:grid-cols-2">
        {checks.map((check) => (
          <li key={check.id} className="flex gap-2 text-sm">
            <StatusIcon status={check.status} className="mt-0.5 h-4 w-4" />
            <span className="min-w-0">
              <span className="sr-only">{HEALTH_LABELS[check.status]}: </span>
              <span className="text-neutral-900 dark:text-neutral-100">{check.title}</span>
              <span className="block text-xs text-neutral-500 dark:text-neutral-400">{check.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

type StatTileProps = { label: string; value: string; note?: string };

export function StatTile({ label, value, note }: StatTileProps) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-lg border border-neutral-200 p-3 dark:border-neutral-800">
      <dt className="text-xs text-neutral-500 dark:text-neutral-400">{label}</dt>
      <dd className="m-0 text-xl font-semibold text-neutral-900 dark:text-neutral-100">{value}</dd>
      {note && <dd className="m-0 text-xs text-neutral-500 dark:text-neutral-400">{note}</dd>}
    </div>
  );
}
