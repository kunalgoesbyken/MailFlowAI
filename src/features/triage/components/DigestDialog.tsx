import { useState } from 'react';
import { Newspaper } from 'lucide-react';
import { useAppStore } from '@/store';
import { formatCount, formatDateTime } from '@/lib/format';
import { useCreditGate } from '@/features/local-ai/useUsesCredits';
import { senderLabel } from '@/lib/sender';
import { DAY_MS } from '@/lib/time';
import type { Email } from '@/types/email';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { AiCost } from '@/features/assistant/AiCost';
import { useAiTask } from '@/features/voice/useAiTask';
import { fetchDigest } from '../api';
import { TRIAGE_META, type DigestEmailInput, type TriageCategory } from '../categories';
import type { DigestResponse } from '../schemas';
import { buildDigestInput } from '../selectors';
import { useTriageStore } from '../store';

type DigestView = {
  since: number;
  newCount: number;
  byCategory: [TriageCategory, number][];
  digest: DigestResponse | null;
};

const countByCategory = (fresh: DigestEmailInput[]): [TriageCategory, number][] => {
  const counts = new Map<TriageCategory, number>();
  for (const { category } of fresh) {
    if (category) counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  return [...counts];
};

export function DigestDialog() {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<DigestView | null>(null);
  const inbox = useAppStore((s) => s.emails.inbox);
  const setSelectedEmailId = useAppStore((s) => s.setSelectedEmailId);
  const labelIndex = useTriageStore((s) => s.labelIndex);
  const lastDigestAt = useTriageStore((s) => s.lastDigestAt);
  const markDigest = useTriageStore((s) => s.markDigest);
  const setActiveTab = useTriageStore((s) => s.setActiveTab);
  const aiGate = useCreditGate();
  const { run, cancel, isLoading, error } = useAiTask((signal: AbortSignal, input: DigestEmailInput[]) => fetchDigest(input, signal));

  const generate = async (): Promise<void> => {
    const startedAt = Date.now();
    const since = lastDigestAt ?? startedAt - DAY_MS;
    const input = buildDigestInput(inbox, labelIndex, since);
    const fresh = input.filter((email) => email.isNew);
    const next = { since, newCount: fresh.length, byCategory: countByCategory(fresh) };

    if (input.length === 0) {
      cancel();
      setView({ ...next, digest: null });
      return;
    }

    const digest = await run(input);
    if (!digest) return;
    markDigest(startedAt);
    setView({ ...next, digest });
  };

  const handleOpenChange = (next: boolean): void => {
    setOpen(next);
    if (next && (!view || error) && !isLoading) void generate();
  };

  const openEmail = (id: string): void => {
    setActiveTab('all');
    setSelectedEmailId(id);
    setOpen(false);
  };

  const rowFor = (id: string) => inbox.find((email) => email.id === id);
  const ready = isLoading || error ? null : view;

  return (
    <>
      <Button variant="ghost" size="sm" disabled={aiGate.disabled} title={aiGate.title} onClick={() => handleOpenChange(true)}>
        <Newspaper />
        Digest
        <AiCost />
      </Button>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="flex max-h-dialog max-w-xl flex-col">
          <DialogHeader>
            <DialogTitle>Your digest</DialogTitle>
            <DialogDescription>
              {ready
                ? `Since ${formatDateTime(ready.since)}`
                : 'What needs a reply and what arrived since you last checked.'}
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto text-sm">
            {isLoading && (
              <div role="status" className="flex items-center gap-2 py-6 text-ink-muted">
                <Spinner />
                Reading your inbox
              </div>
            )}

            {!isLoading && error && <p className="py-4 text-error">{error}</p>}

            {ready && !ready.digest && <p className="py-4 text-ink-muted">Nothing new, and nothing waiting on a reply.</p>}

            {ready?.digest && (
              <div className="flex flex-col gap-4">
                <p>{ready.digest.overview}</p>

                <p className="flex flex-wrap gap-x-3 text-xs text-ink-muted">
                  <span>{formatCount(ready.newCount)} new</span>
                  {ready.byCategory.map(([category, count]) => (
                    <span key={category}>
                      {TRIAGE_META[category].tabName} {count}
                    </span>
                  ))}
                </p>

                <DigestSection
                  title="Needs your reply"
                  rows={ready.digest.needsReply.map(({ id, action }) => ({ id, note: action }))}
                  rowFor={rowFor}
                  onOpen={openEmail}
                />
                <DigestSection
                  title="Worth knowing"
                  rows={ready.digest.highlights.map(({ id, summary }) => ({ id, note: summary }))}
                  rowFor={rowFor}
                  onOpen={openEmail}
                />
              </div>
            )}
          </div>

          {!isLoading && (ready || error) && (
            <div className="flex justify-end">
              <Button variant="outline" size="sm" disabled={aiGate.disabled} title={aiGate.title} onClick={() => void generate()}>
                Refresh
                <AiCost />
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

type DigestSectionProps = {
  title: string;
  rows: { id: string; note: string }[];
  rowFor: (id: string) => Email | undefined;
  onOpen: (id: string) => void;
};

function DigestSection({ title, rows, rowFor, onOpen }: DigestSectionProps) {
  const items = rows.flatMap((row) => {
    const email = rowFor(row.id);
    return email ? [{ ...row, email }] : [];
  });
  if (items.length === 0) return null;

  return (
    <section>
      <h3 className="mb-1 text-sm font-medium">{title}</h3>
      <ul className="flex flex-col">
        {items.map(({ id, note, email }) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => onOpen(id)}
              className="flex w-full flex-col gap-0.5 rounded px-2 py-1.5 text-left hover:bg-hover"
            >
              <span className="truncate font-medium">
                {senderLabel(email.from)}
                <span className="font-normal text-ink-muted"> - {email.subject}</span>
              </span>
              <span className="text-ink-muted">{note}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
