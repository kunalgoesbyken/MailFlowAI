import { useEffect, useMemo, type ReactNode } from 'react';
import { BarChart3 } from 'lucide-react';
import { useAppStore } from '@/store';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { senderLabel } from '@/features/safe-html/sender-label';
import { openSenderInCleanup } from '../actions';
import { computeInsights, type Insights, type SenderRow } from '../compute';
import { formatCount, formatDay, formatDuration, formatHourRange, formatWeekday } from '../format';
import { buildHealthChecks } from '../health';
import { VOLUME_DAYS } from '../limits';
import { loadInsights, startScan, useInsightsStore } from '../store';
import { ChartFigure, DataTable } from './ChartFigure';
import { DigestCard } from './DigestCard';
import { HealthSummary, StatTile } from './HealthSummary';
import { HourChart } from './HourChart';
import { RankedBars, type RankedRow } from './RankedBars';
import { ScanBar } from './ScanBar';
import { VolumeChart, VolumeLegend } from './VolumeChart';

const PRIVACY_NOTE =
  'Insights read only labels and the From, Date and mailing-list headers of your messages, never their content, and are computed in your browser. MailFlow has no server running in the background, so nothing updates while it is closed. The weekly digest sends only these totals, your browser language and the display names (or domains) of your top senders to the AI model.';

function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-16 text-center text-sm text-neutral-500 dark:text-neutral-400">
      <BarChart3 aria-hidden className="h-6 w-6" />
      <p className="font-medium text-neutral-900 dark:text-neutral-100">{title}</p>
      {children}
    </div>
  );
}

const senderRows = (senders: SenderRow[]): RankedRow[] =>
  senders.map((sender) => {
    const label = senderLabel(sender);
    return {
      key: sender.email,
      label,
      title: sender.email,
      value: sender.count,
      extra: `${sender.readPercent}%`,
      action: sender.newsletter ? (
        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => openSenderInCleanup(sender.email)}>
          Unsubscribe
          <span className="sr-only"> from {label} in Cleanup</span>
        </Button>
      ) : undefined,
    };
  });

function SenderFigure({ title, subtitle, senders, empty }: { title: string; subtitle: string; senders: SenderRow[]; empty: string }) {
  return (
    <ChartFigure title={title} subtitle={subtitle}>
      {senders.length === 0 ? (
        <p className="text-sm text-neutral-500 dark:text-neutral-400">{empty}</p>
      ) : (
        <RankedBars caption={title} labelHeader="Sender" valueHeader="Emails" extraHeader="Read" rows={senderRows(senders)} />
      )}
    </ChartFigure>
  );
}

function InsightsBody({ insights }: { insights: Insights }) {
  const snapshot = useInsightsStore((state) => state.snapshot);
  const scanning = useInsightsStore((state) => state.scan.status === 'scanning');
  const checks = useMemo(() => buildHealthChecks(insights), [insights]);
  const firstCovered = insights.days.findIndex((day) => day.covered);

  const volumeSubtitle =
    firstCovered === 0
      ? `Last ${VOLUME_DAYS} days up to ${formatDay(insights.asOf)}.`
      : firstCovered === -1
        ? `Your latest messages are all older than ${VOLUME_DAYS} days.`
        : `Last ${VOLUME_DAYS} days up to ${formatDay(insights.asOf)}. Days before ${formatDay(insights.days[firstCovered].startMs)} are older than the scan, so they are shaded instead of shown as zero.`;

  return (
    <>
      <HealthSummary checks={checks} />

      <dl className="m-0 grid grid-cols-2 gap-3 @2xl:grid-cols-3 @4xl:grid-cols-5">
        <StatTile label="Received" value={formatCount(insights.received)} note="in the scan" />
        <StatTile label="Sent" value={formatCount(insights.sent)} note="in the scan" />
        <StatTile label="Unread in inbox" value={formatCount(insights.inboxUnread)} note="Gmail count" />
        <StatTile
          label="Median reply time"
          value={insights.medianReplyMs === null ? 'None yet' : formatDuration(insights.medianReplyMs)}
          note={`over ${formatCount(insights.replies)} replies`}
        />
        <StatTile
          label="Newsletters opened"
          value={insights.newsletterReadPercent === null ? 'None' : `${insights.newsletterReadPercent}%`}
          note={insights.newsletterShare === null ? undefined : `${insights.newsletterShare}% of received mail`}
        />
      </dl>

      <div className="grid gap-4 @4xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <ChartFigure
          title="Mail per day, received and sent"
          subtitle={volumeSubtitle}
          table={
            <DataTable
              caption="Mail per day"
              columns={['Day', 'Received', 'Sent']}
              rows={insights.days.map((day) =>
                day.covered
                  ? [formatWeekday(day.startMs), day.received, day.sent]
                  : [formatWeekday(day.startMs), 'Older than the scan', 'Older than the scan']
              )}
            />
          }
        >
          <VolumeLegend />
          <VolumeChart days={insights.days} />
        </ChartFigure>
        {snapshot && <DigestCard snapshot={snapshot} disabled={scanning} />}
      </div>

      <div className="grid gap-4 @3xl:grid-cols-2">
        <SenderFigure
          title="Top senders"
          subtitle="By emails received in the scan. Read is the share you opened."
          senders={insights.topSenders}
          empty="No received mail in the scan."
        />
        <SenderFigure
          title="Top newsletters"
          subtitle="Senders whose mail carries mailing-list or unsubscribe headers."
          senders={insights.topNewsletters}
          empty="No newsletters in the scan."
        />
      </div>

      <div className="grid gap-4 @3xl:grid-cols-2">
        <ChartFigure
          title="Unread backlog by age"
          subtitle={`${formatCount(insights.inboxUnread)} unread in your inbox. The ages below cover the ${formatCount(insights.sampledUnread)} found in the scan${insights.complete ? '' : ', so older unread mail may be undercounted'}.`}
        >
          {insights.sampledUnread === 0 ? (
            <p className="text-sm text-neutral-500 dark:text-neutral-400">No unread inbox mail in the scan.</p>
          ) : (
            <RankedBars
              caption="Unread inbox mail by age"
              labelHeader="Age"
              valueHeader="Unread"
              rows={insights.ageBuckets.map((bucket) => ({ key: bucket.label, label: bucket.label, value: bucket.count }))}
            />
          )}
        </ChartFigure>

        <ChartFigure
          title="When your mail arrives"
          subtitle={
            insights.peakHour === null
              ? 'No dated received mail in the scan.'
              : `Received mail by hour, in your local time. Busiest: ${formatHourRange(insights.peakHour)}.`
          }
          table={
            <DataTable
              caption="Received mail by hour"
              columns={['Hour', 'Received']}
              rows={insights.hours.map((count, hour) => [formatHourRange(hour), count])}
            />
          }
        >
          <HourChart hours={insights.hours} />
        </ChartFigure>
      </div>
    </>
  );
}

export function InsightsView() {
  const account = useAppStore((state) => state.user?.emailAddress.toLowerCase() ?? null);
  const snapshot = useInsightsStore((state) => state.snapshot);
  const status = useInsightsStore((state) => state.scan.status);
  const error = useInsightsStore((state) => state.error);
  const notice = useInsightsStore((state) => state.notice);
  const insights = useMemo(() => (snapshot ? computeInsights(snapshot) : null), [snapshot]);

  useEffect(() => {
    if (account) void loadInsights(account);
  }, [account]);

  return (
    <section aria-label="Insights" className="flex h-full flex-col">
      <ScanBar oldestMs={insights?.oldestMs ?? null} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div
          className={cn(
            '@container mx-auto flex max-w-6xl flex-col gap-4 p-4 transition-opacity',
            status === 'scanning' && snapshot && 'opacity-60'
          )}
        >
          {error && (
            <p role="alert" className="text-sm text-error-ink">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="text-sm text-neutral-600 dark:text-neutral-400">
              {notice}
            </p>
          )}

          {!account ? (
            <Message title="Sign in to see insights">Insights are built from your own Gmail account.</Message>
          ) : !insights ? (
            status === 'idle' && (
              <Message title="See how your inbox is doing">
                <p className="max-w-md">
                  Scan your latest messages to chart your mail volume, top senders and newsletters, unread backlog, reply
                  speed and busiest hours. Only labels and a few headers are read.
                </p>
                <Button className="mt-2" onClick={() => void startScan()}>
                  Scan mailbox
                </Button>
              </Message>
            )
          ) : insights.sampleSize === 0 ? (
            <Message title="No messages found">Your mailbox has no messages to analyse yet.</Message>
          ) : (
            <InsightsBody insights={insights} />
          )}
        </div>
      </div>
      <p className="shrink-0 border-t border-neutral-200 px-4 py-2 text-xs text-neutral-500 dark:border-neutral-800">{PRIVACY_NOTE}</p>
    </section>
  );
}
