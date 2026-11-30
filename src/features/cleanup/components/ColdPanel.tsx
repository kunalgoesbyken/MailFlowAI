import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { EmptyState } from '@/components/ui/empty-state';
import { useCreditGate } from '@/features/local-ai/useUsesCredits';
import { AiCost } from '@/features/assistant/AiCost';
import { senderLabel } from '@/lib/sender';
import { COLD_SIGNALS } from '../data/cold-signals';
import { borderlineForAi, type ColdRow } from '../cold';
import { COLD_AI_LIMITS } from '../limits';

type ColdPanelProps = {
  analyzed: boolean;
  rows: ColdRow[];
  selected: ReadonlySet<string>;
  archive: boolean;
  busy: boolean;
  onAnalyze: () => void;
  onToggle: (id: string) => void;
  onSelect: (ids: string[]) => void;
  onArchiveChange: (archive: boolean) => void;
  onAskAi: () => void;
  onApply: () => void;
};

const LEVEL_LABELS = { cold: 'Likely cold', borderline: 'Maybe', clear: '' };

const reasonText = (row: ColdRow): string =>
  row.aiReason ?? row.score.signals.map((signal) => COLD_SIGNALS[signal].label).join(', ');

export function ColdPanel({
  analyzed,
  rows,
  selected,
  archive,
  busy,
  onAnalyze,
  onToggle,
  onSelect,
  onArchiveChange,
  onAskAi,
  onApply,
}: ColdPanelProps) {
  const aiGate = useCreditGate();

  if (!analyzed) {
    return (
      <EmptyState
        title="Find cold outreach"
        action={
          <Button disabled={busy} onClick={onAnalyze}>
            Find cold emails
          </Button>
        }
      >
        Find cold outreach in the scanned emails. This reads who you have written to recently, then scores each email on the device.
        Nothing is stored on a server.
      </EmptyState>
    );
  }

  const likely = rows.filter((row) => row.level === 'cold');
  const askAiCount = borderlineForAi(rows).length;

  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2 text-sm">
        <Button size="sm" variant="outline" onClick={() => onSelect(likely.map((row) => row.message.id))}>
          Select likely cold ({likely.length})
        </Button>
        <Button size="sm" variant="ghost" onClick={() => onSelect([])}>
          Clear
        </Button>
        {askAiCount > 0 && (
          <Button
            size="sm"
            variant="outline"
            disabled={busy || aiGate.disabled}
            onClick={onAskAi}
            title={aiGate.title ?? 'Sends the sender, subject and a short snippet of these emails to the AI provider'}
          >
            Ask AI about {askAiCount} unsure
            <AiCost per={`${COLD_AI_LIMITS.batchSize} emails`} />
          </Button>
        )}
        <label className="ml-auto flex items-center gap-1.5">
          <Checkbox checked={archive} onChange={(event) => onArchiveChange(event.target.checked)} />
          Also archive
        </label>
        <Button size="sm" disabled={busy || selected.size === 0} onClick={onApply}>
          Label {selected.size || ''} as cold
        </Button>
      </div>

      <div>
        {rows.length === 0 ? (
          <EmptyState title="No cold emails found in the scanned range." />
        ) : (
          rows.map((row) => (
            <label
              key={row.message.id}
              className="flex items-start gap-3 border-b border-line-subtle px-4 py-2 text-sm hover:bg-hover"
            >
              <Checkbox
                checked={selected.has(row.message.id)}
                onChange={() => onToggle(row.message.id)}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate">
                  <span className="font-medium">{senderLabel({ name: row.message.senderName, email: row.message.senderEmail })}</span>
                  <span className="text-ink-muted"> - {row.message.subject || '(no subject)'}</span>
                </p>
                <p className="truncate text-xs text-ink-muted">{reasonText(row)}</p>
              </div>
              <span className="shrink-0 text-xs text-ink-muted">{LEVEL_LABELS[row.level]}</span>
            </label>
          ))
        )}
      </div>
    </div>
  );
}
