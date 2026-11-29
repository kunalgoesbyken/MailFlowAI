import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { parseRuleText } from '../api';
import { reservedLabelProblem } from '../labels';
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

export function RuleComposer() {
  const addRule = useRulesStore((state) => state.addRule);
  const [text, setText] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const create = async (): Promise<void> => {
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

  const save = async (enabled: boolean): Promise<void> => {
    if (!pending || busy) return;
    setBusy(true);
    try {
      await addRule(pending.text, pending.rule, enabled);
      toast.success(enabled ? 'Rule is on. It applies to new mail from now on.' : 'Rule saved, turned off');
      setPending(null);
      setText('');
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="New rule" className="grid gap-3 rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
      <label htmlFor="rule-text" className="text-sm font-medium">
        Describe a rule in plain English
      </label>
      <Textarea
        id="rule-text"
        value={text}
        maxLength={RULE_LIMITS.textChars}
        placeholder={EXAMPLES[0]}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) void create();
        }}
        className="min-h-[64px]"
      />
      <div className="flex flex-wrap items-center gap-2">
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => setText(example)}
            className="rounded-full border border-neutral-200 px-2.5 py-0.5 text-xs text-neutral-600 hover:bg-neutral-100 dark:border-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-900"
          >
            {example}
          </button>
        ))}
        <Button size="sm" className="ml-auto" disabled={busy || !text.trim()} onClick={() => void create()}>
          {busy && !pending ? 'Reading rule...' : 'Create rule'}
        </Button>
      </div>
      <p className="text-xs text-neutral-500">
        Creating a rule sends only its text to the AI model. Matching runs in your browser without AI. A draft action sends the
        email thread to the AI model when it runs. Allowed actions: add a label, archive, mark read, star, snooze, save a reply
        draft. Rules never send, forward or delete mail.
      </p>
      {error && (
        <p role="alert" className="text-xs text-error-ink">
          {error}
        </p>
      )}
      {pending && (
        <div className="grid gap-3 rounded-md bg-neutral-50 p-3 dark:bg-neutral-900">
          <p className="text-sm font-medium">{pending.rule.name}</p>
          <RuleSummary rule={pending.rule} />
          <RulePreview rule={pending.rule} />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={busy} onClick={() => void save(true)}>
              Save and turn on
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => void save(false)}>
              Save turned off
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setPending(null)}>
              Discard
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
