import { AlertOctagon, AlertTriangle, CheckCircle2, type LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { HEALTH_LABELS, overallStatus, type HealthCheck, type HealthStatus } from '../health';

const STATUS_STYLE: Record<HealthStatus, { icon: LucideIcon; color: string }> = {
  good: { icon: CheckCircle2, color: 'text-success' },
  warning: { icon: AlertTriangle, color: 'text-warning' },
  serious: { icon: AlertOctagon, color: 'text-error' },
};

function StatusIcon({ status, className }: { status: HealthStatus; className?: string }) {
  const { icon: Icon, color } = STATUS_STYLE[status];
  return <Icon aria-hidden className={cn('shrink-0', color, className)} />;
}

export function HealthSummary({ checks }: { checks: HealthCheck[] }) {
  const status = overallStatus(checks);

  return (
    <Card role="region" aria-labelledby="insights-health">
      <h3 id="insights-health" className="flex items-center gap-2 text-sm font-medium">
        <StatusIcon status={status} className="size-5" />
        Inbox health: {HEALTH_LABELS[status]}
      </h3>
      <ul className="mt-3 grid gap-2 @xl:grid-cols-2">
        {checks.map((check) => (
          <li key={check.id} className="flex gap-2 text-sm">
            <StatusIcon status={check.status} className="mt-0.5 size-4" />
            <span className="min-w-0">
              <span className="sr-only">{HEALTH_LABELS[check.status]}: </span>
              <span className="text-ink">{check.title}</span>
              <span className="block text-xs text-ink-muted">{check.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

type StatTileProps = { label: string; value: string; note?: string };

export function StatTile({ label, value, note }: StatTileProps) {
  return (
    <Card className="flex min-w-0 flex-col gap-0.5 p-3">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="m-0 text-xl font-normal text-ink">{value}</dd>
      {note && <dd className="m-0 text-xs text-ink-muted">{note}</dd>}
    </Card>
  );
}
