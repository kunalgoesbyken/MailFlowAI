import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Switch } from '@/components/ui/switch';
import { AiCost, AiCostNote } from '@/features/assistant/AiCost';
import { FlowViewShell } from '@/features/flow/components/FlowViewShell';
import { ReplyTrackingCard } from '@/features/replies/components/ReplyTrackingCard';
import { formatWhen } from '@/lib/format';
import { plural } from '@/lib/plural';
import { useTriageStore } from '@/features/triage/store';
import { useVoiceProfile } from '@/features/voice/store';
import type { HistoryEntry } from '../db';
import { errorMessage } from '../errors';
import { canUndo, describeEntry } from '../history';
import { AI_DRAFT_LABEL } from '../labels';
import { RUN_LIMITS } from '../runner';
import { runAutomationsNow } from '../schedule';
import { undoHistoryEntry } from '../undo';
import { useRulesStore, type RunSummary } from '../store';
import { useDraftVoice } from '../useDraftVoice';
import { RuleCard } from './RuleCard';
import { RuleComposer } from './RuleComposer';

const HISTORY_ROWS = 50;
const AUTO_DRAFT_ID = 'auto-draft-replies';

const NOTE = `Rules run only while MailFlow is open in this browser, on loaded inbox mail dated after you turn a rule on, and handle each email once. A run makes at most ${RUN_LIMITS.maxActions} changes.`;

function AutoDraftCard() {
  const settings = useRulesStore((state) => state.settings);
  const setAutoDraft = useRulesStore((state) => state.setAutoDraft);
  const triageMode = useTriageStore((state) => state.mode);
  const { profile } = useVoiceProfile();
  const enabled = settings?.autoDraft ?? false;

  const toggle = (next: boolean): void => {
    setAutoDraft(next).catch((error: unknown) => toast.error(errorMessage(error)));
  };

  return (
    <Card role="region" aria-label="Auto-draft replies" className="grid gap-2">
      <label htmlFor={AUTO_DRAFT_ID} className="flex items-center justify-between gap-3 text-sm font-medium">
        Auto-draft replies
        <Switch id={AUTO_DRAFT_ID} checked={enabled} onCheckedChange={toggle} />
      </label>
      <p className="text-xs text-ink-muted">
        New emails sorted as Needs reply get a draft in your voice in Gmail Drafts, labelled <code className="whitespace-nowrap">{AI_DRAFT_LABEL}</code>. Drafts are
        never sent. They are written only when you press Run now: up to {RUN_LIMITS.maxDrafts} per run<AiCostNote>, <AiCost /> each</AiCostNote>.
      </p>
      {enabled && triageMode !== 'on' && (
        <p className="text-xs text-warning">
          AI sorting is off, so new emails are not marked Needs reply and no drafts are made. Turn on Sort inbox with AI in the inbox settings.
        </p>
      )}
      {enabled && !profile && (
        <p className="text-xs text-ink-muted">No voice profile yet, so drafts use a plain neutral tone.</p>
      )}
    </Card>
  );
}

function HistoryList() {
  const history = useRulesStore((state) => state.history);
  const [undoing, setUndoing] = useState<string | null>(null);

  const undo = async (entry: HistoryEntry): Promise<void> => {
    setUndoing(entry.id);
    try {
      await undoHistoryEntry(entry);
      toast.success(entry.draftId ? 'Undone. The reply draft is no longer in Gmail Drafts.' : 'Undone');
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setUndoing(null);
    }
  };

  if (history.length === 0) {
    return <p className="px-4 py-3 text-xs text-ink-muted">Nothing has run yet.</p>;
  }

  return (
    <ul>
      {history.slice(0, HISTORY_ROWS).map((entry) => (
        <li key={entry.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line-subtle px-4 py-2 text-xs hover:bg-hover">
          <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
            <p className="truncate font-medium text-ink">{entry.subject || '(no subject)'}</p>
            <p className="truncate text-ink-muted">
              {entry.from} · {entry.ruleNames.join(', ')} · {formatWhen(entry.at)}
            </p>
            <p className="text-ink-muted">{describeEntry(entry)}</p>
            {entry.error && <p className="text-error">{entry.error}</p>}
          </div>
          {entry.undoneAt !== null ? (
            <span className="shrink-0 text-ink-muted">Undone</span>
          ) : (
            canUndo(entry) && (
              <Button variant="outline" size="sm" disabled={undoing !== null} onClick={() => void undo(entry)}>
                {undoing === entry.id ? 'Undoing...' : 'Undo'}
              </Button>
            )
          )}
        </li>
      ))}
    </ul>
  );
}

const lastRunText = (lastRun: RunSummary): string =>
  `Last run ${formatWhen(lastRun.at)}: ${plural(lastRun.emails, 'email')} handled${
    lastRun.failed > 0 ? `, ${lastRun.failed} with problems` : ''
  }${lastRun.capped ? ', stopped at the per-run limit' : ''}.`;

function RunStatus() {
  const running = useRulesStore((state) => state.running);
  const lastRun = useRulesStore((state) => state.lastRun);
  const hasHistory = useRulesStore((state) => state.history.length > 0);
  const voice = useDraftVoice();

  const runNow = (): void => {
    runAutomationsNow(voice.current).catch((error: unknown) => toast.error(errorMessage(error)));
  };

  return (
    <div className="flex items-center gap-3 text-xs text-ink-muted">
      <span className="flex-1">{running ? 'Running...' : hasHistory && lastRun ? lastRunText(lastRun) : null}</span>
      <Button variant="outline" size="sm" disabled={running} onClick={runNow}>
        Run now
      </Button>
    </div>
  );
}

export function AutomationsView() {
  const loaded = useRulesStore((state) => state.loaded);
  const loadError = useRulesStore((state) => state.loadError);
  const rules = useRulesStore((state) => state.rules);
  const load = useRulesStore((state) => state.load);

  useEffect(() => {
    void load();
  }, [load]);

  if (loadError) {
    return <EmptyState title="Could not load automations">Rules are kept in this browser&apos;s storage.</EmptyState>;
  }
  if (!loaded) return <div aria-busy="true" className="p-4 text-sm text-ink-muted">Loading...</div>;

  return (
    <FlowViewShell title="Automations" note={NOTE}>
      <div className="grid gap-4 p-4">
        <RuleComposer />
        <AutoDraftCard />
        <ReplyTrackingCard />
        <Card role="region" aria-label="Rules" className="p-0">
          <div className="border-b border-line px-4 py-2">
            <h2 className="text-base font-normal">Rules</h2>
          </div>
          {rules.length === 0 ? (
            <p className="px-4 py-3 text-xs text-ink-muted">No rules yet. Describe one above.</p>
          ) : (
            <ul>
              {rules.map((rule) => (
                <RuleCard key={rule.id} rule={rule} />
              ))}
            </ul>
          )}
        </Card>
        <Card role="region" aria-label="History" className="p-0">
          <div className="grid gap-2 border-b border-line px-4 py-2">
            <h2 className="text-base font-normal">History</h2>
            <RunStatus />
          </div>
          <HistoryList />
        </Card>
      </div>
    </FlowViewShell>
  );
}
