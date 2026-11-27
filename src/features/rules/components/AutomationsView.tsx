import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { formatWhen } from '@/features/flow/snooze-times';
import { FlowViewMessage, FlowViewShell } from '@/features/flow/components/FlowViewShell';
import { useTriageStore } from '@/features/triage/store';
import { useVoiceProfile } from '@/features/voice/store';
import type { HistoryEntry } from '../db';
import { errorMessage } from '../errors';
import { AI_DRAFT_LABEL, INBOX_LABEL, STARRED_LABEL, UNREAD_LABEL } from '../labels';
import { RUN_INTERVAL_MS, RUN_LIMITS, runAutomations, undoHistoryEntry } from '../runner';
import { useRulesStore } from '../store';
import { useDraftVoice } from '../useDraftVoice';
import { RuleCard } from './RuleCard';
import { RuleComposer } from './RuleComposer';

const MS_PER_MINUTE = 60_000;
const HISTORY_ROWS = 50;

const NOTE = `There is no server. Automations run only while MailFlow is open in this browser: when it loads, after each inbox sync and every ${
  RUN_INTERVAL_MS / MS_PER_MINUTE
} minutes. They check the emails MailFlow has loaded in your inbox, only act on mail dated after a rule was turned on, and handle each email once per rule. Each run makes at most ${
  RUN_LIMITS.maxActions
} changes and ${RUN_LIMITS.maxDrafts} drafts. Rules and history are saved in this browser only.`;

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
    <section aria-label="Auto-draft replies" className="grid gap-2 rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
      <label className="flex items-center justify-between gap-3 text-sm font-medium">
        Auto-draft replies
        <input
          type="checkbox"
          role="switch"
          checked={enabled}
          onChange={(event) => toggle(event.target.checked)}
          className="h-4 w-4 accent-accent-600"
        />
      </label>
      <p className="text-xs text-neutral-500">
        For new emails that AI sorting marks as Needs reply, MailFlow writes a reply in your voice, saves it to Gmail Drafts and adds
        the label <code>{AI_DRAFT_LABEL}</code> to the email. Drafts are never sent: you review and send them yourself. The thread
        text is sent to the AI model. At most {RUN_LIMITS.maxDrafts} drafts per run.
      </p>
      {enabled && triageMode !== 'on' && (
        <p className="text-xs text-amber-700 dark:text-amber-500">
          AI sorting is off, so new emails are not marked Needs reply and no drafts are made. Turn on auto-sort in the inbox.
        </p>
      )}
      {enabled && !profile && (
        <p className="text-xs text-neutral-500">No voice profile yet, so drafts use a plain neutral tone.</p>
      )}
    </section>
  );
}

const describeEntry = (entry: HistoryEntry): string => {
  const parts = entry.addedNames.map((name) => `Labelled ${name}`);
  if (entry.added.includes(STARRED_LABEL)) parts.push('Starred');
  if (entry.removed.includes(INBOX_LABEL)) parts.push('Archived');
  if (entry.removed.includes(UNREAD_LABEL)) parts.push('Marked read');
  if (entry.snoozedUntil !== null) parts.push(`Snoozed until ${formatWhen(entry.snoozedUntil)}`);
  if (entry.draftId) parts.push('Reply draft saved (not sent)');
  return parts.length > 0 ? parts.join(' · ') : 'Matched, nothing needed changing';
};

const canUndo = (entry: HistoryEntry): boolean =>
  entry.undoneAt === null && (entry.added.length > 0 || entry.removed.length > 0 || entry.snoozedUntil !== null);

function HistoryList() {
  const history = useRulesStore((state) => state.history);
  const [undoing, setUndoing] = useState<string | null>(null);

  const undo = async (entry: HistoryEntry): Promise<void> => {
    setUndoing(entry.id);
    try {
      await undoHistoryEntry(entry);
      toast.success(entry.draftId ? 'Undone. The reply draft stays in Gmail Drafts.' : 'Undone');
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setUndoing(null);
    }
  };

  if (history.length === 0) {
    return <p className="px-4 py-3 text-xs text-neutral-500">Nothing has run yet.</p>;
  }

  return (
    <ul>
      {history.slice(0, HISTORY_ROWS).map((entry) => (
        <li key={entry.id} className="flex items-center gap-3 border-b border-neutral-100 px-4 py-2 text-xs dark:border-neutral-900">
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium text-neutral-900 dark:text-neutral-100">{entry.subject || '(no subject)'}</p>
            <p className="truncate text-neutral-500">
              {entry.from} · {entry.ruleNames.join(', ')} · {formatWhen(entry.at)}
            </p>
            <p className="text-neutral-600 dark:text-neutral-400">{describeEntry(entry)}</p>
            {entry.error && <p className="text-red-600">{entry.error}</p>}
          </div>
          {entry.undoneAt !== null ? (
            <span className="shrink-0 text-neutral-500">Undone</span>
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

function RunStatus() {
  const running = useRulesStore((state) => state.running);
  const lastRun = useRulesStore((state) => state.lastRun);
  const voice = useDraftVoice();

  const runNow = (): void => {
    runAutomations(voice.current).catch((error: unknown) => toast.error(errorMessage(error)));
  };

  return (
    <div className="flex items-center gap-3 text-xs text-neutral-500">
      <span className="flex-1">
        {running
          ? 'Running...'
          : lastRun
            ? `Last run ${formatWhen(lastRun.at)}: ${lastRun.emails} ${lastRun.emails === 1 ? 'email' : 'emails'} handled${
                lastRun.failed > 0 ? `, ${lastRun.failed} with problems` : ''
              }${lastRun.capped ? ', stopped at the per-run limit' : ''}.`
            : 'Not run yet in this session.'}
      </span>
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
    return <FlowViewMessage title="Could not load automations">Rules are kept in this browser&apos;s storage.</FlowViewMessage>;
  }
  if (!loaded) return <div aria-busy="true" className="p-4 text-sm text-neutral-500">Loading...</div>;

  return (
    <FlowViewShell title="Automations" note={NOTE}>
      <div className="grid gap-4 p-4">
        <RuleComposer />
        <AutoDraftCard />
        <section aria-label="Rules" className="rounded-lg border border-neutral-200 dark:border-neutral-800">
          <div className="border-b border-neutral-200 px-4 py-2 dark:border-neutral-800">
            <h2 className="text-sm font-medium">Rules</h2>
          </div>
          {rules.length === 0 ? (
            <p className="px-4 py-3 text-xs text-neutral-500">No rules yet. Describe one above.</p>
          ) : (
            <ul>
              {rules.map((rule) => (
                <RuleCard key={rule.id} rule={rule} />
              ))}
            </ul>
          )}
        </section>
        <section aria-label="History" className="rounded-lg border border-neutral-200 dark:border-neutral-800">
          <div className="grid gap-2 border-b border-neutral-200 px-4 py-2 dark:border-neutral-800">
            <h2 className="text-sm font-medium">History</h2>
            <RunStatus />
          </div>
          <HistoryList />
        </section>
      </div>
    </FlowViewShell>
  );
}
