import { formatCount } from '@/lib/format';
import { HOUR_MS } from '@/lib/time';
import { percent, type Insights } from './compute';
import { formatDuration } from './format';

export type HealthStatus = 'good' | 'warning' | 'serious';

export type HealthCheck = { id: string; status: HealthStatus; title: string; detail: string };

const THRESHOLDS = {
  unreadGood: 25,
  unreadWarning: 250,
  oldUnreadSharePercent: 50,
  newsletterReadGoodPercent: 50,
  newsletterReadWarningPercent: 20,
  replyGoodMs: 24 * HOUR_MS,
  replyWarningMs: 72 * HOUR_MS,
} as const;

const RANK: Record<HealthStatus, number> = { good: 0, warning: 1, serious: 2 };

export const HEALTH_LABELS: Record<HealthStatus, string> = {
  good: 'Healthy',
  warning: 'Needs attention',
  serious: 'Overloaded',
};

const byLevel = (value: number, good: number, warning: number): HealthStatus =>
  value <= good ? 'good' : value <= warning ? 'warning' : 'serious';

export const buildHealthChecks = (insights: Insights): HealthCheck[] => {
  const checks: HealthCheck[] = [
    {
      id: 'unread',
      status: byLevel(insights.inboxUnread, THRESHOLDS.unreadGood, THRESHOLDS.unreadWarning),
      title: `${formatCount(insights.inboxUnread)} unread in your inbox`,
      detail: 'Counted by Gmail across your whole inbox, not only the scanned messages.',
    },
  ];

  const oldShare = percent(insights.unreadOlderThanMonth, insights.sampledUnread);
  if (oldShare !== null) {
    checks.push({
      id: 'stale',
      status: oldShare >= THRESHOLDS.oldUnreadSharePercent ? 'serious' : oldShare > 0 ? 'warning' : 'good',
      title: `${oldShare}% of scanned unread mail is over a month old`,
      detail: 'Old unread mail is usually safe to archive or mark as read in bulk from Cleanup.',
    });
  }

  if (insights.newsletterReadPercent !== null) {
    const read = insights.newsletterReadPercent;
    checks.push({
      id: 'newsletters',
      status:
        read >= THRESHOLDS.newsletterReadGoodPercent
          ? 'good'
          : read >= THRESHOLDS.newsletterReadWarningPercent
            ? 'warning'
            : 'serious',
      title: `You open ${read}% of your newsletters`,
      detail: `Newsletters are ${insights.newsletterShare ?? 0}% of the mail you received in the scan.`,
    });
  }

  if (insights.medianReplyMs !== null) {
    checks.push({
      id: 'reply',
      status: byLevel(insights.medianReplyMs, THRESHOLDS.replyGoodMs, THRESHOLDS.replyWarningMs),
      title: `You reply in ${formatDuration(insights.medianReplyMs)} (median)`,
      detail: `Across ${formatCount(insights.replies)} replies found in the scan.`,
    });
  }

  return checks;
};

export const overallStatus = (checks: HealthCheck[]): HealthStatus =>
  checks.reduce<HealthStatus>((worst, check) => (RANK[check.status] > RANK[worst] ? check.status : worst), 'good');
