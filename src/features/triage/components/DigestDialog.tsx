import { useState } from 'react';
import { Loader2, Newspaper } from 'lucide-react';
import { useAppStore } from '@/store';
import { formatFullDate } from '@/lib/utils';
import { useAiGate } from '@/lib/ai-credits-store';
import type { Email } from '@/types/email';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { senderLabel } from '@/features/safe-html/sender-label';
import { fetchDigest } from '../api';
import { TRIAGE_META, type TriageCategory } from '../categories';
import type { DigestResponse } from '../schemas';
import { buildDigestInput } from '../selectors';
import { useTriageStore } from '../store';

const DEFAULT_WINDOW_MS = 24 * 60 * 60 * 1000;

type DigestView = {
  since: number;
  newCount: number;
  byCategory: [TriageCategory, number][];
  digest: DigestResponse | null;
};

type DigestState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; view: DigestView };

export function DigestDialog() {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<DigestState>({ status: 'idle' });
  const inbox = useAppStore((s) => s.emails.inbox);
  const setSelectedEmailId = useAppStore((s) => s.setSelectedEmailId);
  const labelIndex = useTriageStore((s) => s.labelIndex);
  const lastDigestAt = useTriageStore((s) => s.lastDigestAt);
  const markDigest = useTriageStore((s) => s.markDigest);
  const setActiveTab = useTriageStore((s) => s.setActiveTab);
  const aiGate = useAiGate();

  const generate = async (): Promise<void> => {
    const startedAt = Date.now();
    const since = lastDigestAt ?? startedAt - DEFAULT_WINDOW_MS;
    const input = buildDigestInput(inbox, labelIndex, since);
    const fresh = input.filter((email) => email.isNew);
    const counts = new Map<TriageCategory, number>();
    for (const { category } of fresh) {
      if (category) counts.set(category, (counts.get(category) ?? 0) + 1);
    }
    const view = { since, newCount: fresh.length, byCategory: [...counts] };

    if (input.length === 0) {
      setState({ status: 'ready', view: { ...view, digest: null } });
      return;
    }

    setState({ status: 'loading' });
    try {
      const digest = await fetchDigest(input);
      markDigest(startedAt);
      setState({ status: 'ready', view: { ...view, digest } });
    } catch (error) {
      setState({ status: 'error', message: error instanceof Error ? error.message : 'Failed to build digest' });
    }
  };

  const handleOpenChange = (next: boolean): void => {
    setOpen(next);
    if (next && state.status !== 'ready' && state.status !== 'loading') void generate();
  };

  const openEmail = (id: string): void => {
    setActiveTab('all');
    setSelectedEmailId(id);
    setOpen(false);
  };

  const rowFor = (id: string) => inbox.find((email) => email.id === id);

  return (
    <>
      <Button variant="ghost" size="sm" disabled={aiGate.disabled} title={aiGate.title} onClick={() => handleOpenChange(true)}>
        <Newspaper />
        Digest
      </Button>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="flex max-h-[80vh] max-w-xl flex-col">
          <DialogHeader>
            <DialogTitle>Your digest</DialogTitle>
            <DialogDescription>
              {state.status === 'ready'
                ? `Since ${formatFullDate(new Date(state.view.since))}`
                : 'What needs a reply and what arrived since you last checked.'}
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto text-sm">
            {state.status === 'loading' && (
              <div role="status" className="flex items-center gap-2 py-6 text-neutral-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                Reading your inbox
              </div>
            )}

            {state.status === 'error' && <p className="py-4 text-error-ink">{state.message}</p>}

            {state.status === 'ready' && !state.view.digest && (
              <p className="py-4 text-neutral-500">Nothing new, and nothing waiting on a reply.</p>
            )}

            {state.status === 'ready' && state.view.digest && (
              <div className="flex flex-col gap-4">
                <p>{state.view.digest.overview}</p>

                <p className="flex flex-wrap gap-1.5 text-xs text-neutral-500">
                  <span>{state.view.newCount} new</span>
                  {state.view.byCategory.map(([category, count]) => (
                    <span key={category} className="rounded-full bg-neutral-100 px-2 py-0.5 dark:bg-neutral-800">
                      {TRIAGE_META[category].tabName} {count}
                    </span>
                  ))}
                </p>

                <DigestSection
                  title="Needs your reply"
                  rows={state.view.digest.needsReply.map(({ id, action }) => ({ id, note: action }))}
                  rowFor={rowFor}
                  onOpen={openEmail}
                />
                <DigestSection
                  title="Worth knowing"
                  rows={state.view.digest.highlights.map(({ id, summary }) => ({ id, note: summary }))}
                  rowFor={rowFor}
                  onOpen={openEmail}
                />
              </div>
            )}
          </div>

          {(state.status === 'ready' || state.status === 'error') && (
            <div className="flex justify-end">
              <Button variant="outline" size="sm" disabled={aiGate.disabled} title={aiGate.title} onClick={() => void generate()}>
                Refresh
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
      <h3 className="mb-1 text-xs font-medium uppercase tracking-wide text-neutral-500">{title}</h3>
      <ul className="flex flex-col">
        {items.map(({ id, note, email }) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => onOpen(id)}
              className="flex w-full flex-col gap-0.5 rounded-md px-2 py-1.5 text-left hover:bg-neutral-100 dark:hover:bg-neutral-900"
            >
              <span className="truncate font-medium">
                {senderLabel(email.from)}
                <span className="font-normal text-neutral-500"> - {email.subject}</span>
              </span>
              <span className="text-neutral-600 dark:text-neutral-400">{note}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
