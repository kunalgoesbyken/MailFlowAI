import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAiGate } from '@/lib/ai-credits-store';
import { senderLabel } from '@/features/safe-html/sender-label';
import { COLD_SIGNALS } from '../data/cold-signals';
import { borderlineForAi, type ColdRow } from '../cold';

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
  const aiGate = useAiGate();

  if (!analyzed) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-sm text-neutral-500">
        <p className="max-w-md">
          Find cold outreach in the scanned emails. This reads who you have written to recently, then scores each
          email on the device. Nothing is stored on a server.
        </p>
        <Button disabled={busy} onClick={onAnalyze}>
          Find cold emails
        </Button>
      </div>
    );
  }

  const likely = rows.filter((row) => row.level === 'cold');
  const askAiCount = borderlineForAi(rows).length;

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-neutral-200 px-4 py-2 text-sm dark:border-neutral-800">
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
            <Sparkles /> Ask AI about {askAiCount} unsure
          </Button>
        )}
        <label className="ml-auto flex items-center gap-1.5">
          <input type="checkbox" checked={archive} onChange={(event) => onArchiveChange(event.target.checked)} />
          Also archive
        </label>
        <Button size="sm" disabled={busy || selected.size === 0} onClick={onApply}>
          Label {selected.size || ''} as cold
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {rows.length === 0 ? (
          <p className="p-6 text-center text-sm text-neutral-500">No cold emails found in the scanned range.</p>
        ) : (
          rows.map((row) => (
            <label
              key={row.message.id}
              className="flex items-start gap-3 border-b border-neutral-100 px-4 py-2 text-sm dark:border-neutral-900"
            >
              <input
                type="checkbox"
                className="mt-1"
                checked={selected.has(row.message.id)}
                onChange={() => onToggle(row.message.id)}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate">
                  <span className="font-medium">{senderLabel({ name: row.message.senderName, email: row.message.senderEmail })}</span>
                  <span className="text-neutral-500"> - {row.message.subject || '(no subject)'}</span>
                </p>
                <p className="truncate text-xs text-neutral-500">{reasonText(row)}</p>
              </div>
              <span className="shrink-0 text-xs text-neutral-500">{LEVEL_LABELS[row.level]}</span>
            </label>
          ))
        )}
      </div>
    </div>
  );
}
