import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Notice } from '@/components/ui/notice';
import { Textarea } from '@/components/ui/textarea';
import { useCreditGate } from '@/features/local-ai/useUsesCredits';
import { AiCost } from '@/features/assistant/AiCost';
import { parseRuleText } from '../api';
import { clearRuleSeed, peekRuleSeed } from '../composer-seed';
import type { StoredRule } from '../db';
import { reservedLabelProblem } from '../labels';
import { FIRST_TIME_SENDER_PRESET, type RulePreset } from '../presets';
import { RULE_LIMITS, type Rule } from '../schema';
import { errorMessage } from '../errors';
import { useRulesStore } from '../store';
import { RulePreview, RuleSummary } from './RulePreview';

const EXAMPLES = [
  'Archive anything from LinkedIn',
  'Star emails from priya@acme.com that mention invoice',
  'Label receipts as Finance and mark them read',
];

type Pending = { text: string; rule: Rule };

type RuleComposerProps = {
  editing?: StoredRule;
  onDone?: () => void;
};

export function RuleComposer({ editing, onDone }: RuleComposerProps) {
  const addRule = useRulesStore((state) => state.addRule);
  const updateRule = useRulesStore((state) => state.updateRule);
  const [text, setText] = useState(editing?.text ?? peekRuleSeed());
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const aiGate = useCreditGate(true);
  const inputId = editing ? `rule-text-${editing.id}` : 'rule-text';

  useEffect(() => {
    if (!editing) clearRuleSeed();
  }, [editing]);

  const read = async (): Promise<void> => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    setPending(null);
    try {
      const rule = await parseRuleText(trimmed);
      const problem = reservedLabelProblem(rule);
      if (problem) setError(problem);
      else setPending({ text: trimmed, rule });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const applyPreset = ({ text: presetText, rule }: RulePreset): void => {
    setError(null);
    setText(presetText);
    setPending({ text: presetText, rule });
  };

  const persist = async (save: (next: Pending) => Promise<void>, message: string): Promise<void> => {
    if (!pending || busy) return;
    setBusy(true);
    try {
      await save(pending);
      toast.success(message);
      setPending(null);
      setText('');
      onDone?.();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const create = (enabled: boolean): Promise<void> =>
    persist(
      (next) => addRule(next.text, next.rule, enabled),
      enabled ? 'Rule is on. It applies to new inbox mail while MailFlow is open.' : 'Rule saved, turned off'
    );

  const saveEdit = (target: StoredRule): Promise<void> =>
    persist((next) => updateRule(target.id, next.text, next.rule), 'Rule updated');

  return (
    <Card role="region" aria-label={editing ? `Edit ${editing.rule.name}` : 'New rule'} className="grid gap-3">
      <label htmlFor={inputId} className="text-sm font-medium">
        {editing ? 'Change the rule in your own words' : 'Describe a rule in your own words'}
      </label>
      <Textarea
        id={inputId}
        value={text}
        maxLength={RULE_LIMITS.textChars}
        placeholder={EXAMPLES[0]}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) void read();
        }}
        className="min-h-16"
      />
      <div className="flex flex-wrap items-center gap-2">
        {!editing &&
          EXAMPLES.map((example) => (
            <Chip key={example} onClick={() => setText(example)}>
              {example}
            </Chip>
          ))}
        {!editing && (
          <Chip onClick={() => applyPreset(FIRST_TIME_SENDER_PRESET)}>{FIRST_TIME_SENDER_PRESET.label}</Chip>
        )}
        {editing && (
          <Button size="sm" variant="ghost" disabled={busy} onClick={onDone}>
            Cancel
          </Button>
        )}
        <Button size="sm" className="ml-auto" disabled={busy || !text.trim() || aiGate.disabled} title={aiGate.title} onClick={() => void read()}>
          {busy && !pending ? (
            'Reading rule...'
          ) : (
            <>
              {editing ? 'Read changes' : 'Create rule'}
              <AiCost serverFallback />
            </>
          )}
        </Button>
      </div>
      {!editing && (
        <p className="text-xs text-ink-muted">
          Only the rule text goes to the AI model; matching runs in your browser. Rules can add a label, archive, mark read, star, snooze
          or save a reply draft, which sends the thread to the AI model. They never send, forward or delete mail.
        </p>
      )}
      {editing && (
        <p className="text-xs text-ink-muted">
          The rule keeps its on or off state. Emails it already handled are not handled again.
        </p>
      )}
      {error && (
        <Notice variant="error" className="rounded">
          {error}
        </Notice>
      )}
      {pending && (
        <Card variant="muted" className="grid gap-3 rounded p-3">
          <p className="text-sm font-medium">{pending.rule.name}</p>
          <RuleSummary rule={pending.rule} />
          <RulePreview rule={pending.rule} />
          <div className="flex flex-wrap gap-2">
            {editing ? (
              <Button size="sm" disabled={busy} onClick={() => void saveEdit(editing)}>
                Save changes
              </Button>
            ) : (
              <>
                <Button size="sm" disabled={busy} onClick={() => void create(true)}>
                  Save and turn on
                </Button>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => void create(false)}>
                  Save turned off
                </Button>
              </>
            )}
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setPending(null)}>
              Discard
            </Button>
          </div>
        </Card>
      )}
    </Card>
  );
}
