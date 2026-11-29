import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import type { StoredRule } from '../db';
import { RUN_LIMITS } from '../runner';
import { applyRuleNow } from '../schedule';
import { errorMessage } from '../errors';
import { useRulesStore } from '../store';
import { useDraftVoice } from '../useDraftVoice';
import { RuleComposer } from './RuleComposer';
import { RulePreview, RuleSummary } from './RulePreview';

export function RuleCard({ rule }: { rule: StoredRule }) {
  const setEnabled = useRulesStore((state) => state.setEnabled);
  const removeRule = useRulesStore((state) => state.removeRule);
  const voice = useDraftVoice();
  const [testing, setTesting] = useState(false);
  const [applying, setApplying] = useState(false);
  const [editing, setEditing] = useState(false);

  const toggle = (enabled: boolean): void => {
    setEnabled(rule.id, enabled).catch((error: unknown) => toast.error(errorMessage(error)));
  };

  const remove = (): void => {
    if (!window.confirm(`Delete the rule "${rule.rule.name}"? Changes it already made stay in Gmail.`)) return;
    removeRule(rule.id).catch((error: unknown) => toast.error(errorMessage(error)));
  };

  const apply = async (): Promise<void> => {
    setApplying(true);
    try {
      const summary = await applyRuleNow(rule.id, voice.current);
      if (summary.emails === 0) toast.info('Nothing to change. Emails this rule already handled are skipped.');
      else toast.success(`Applied to ${summary.emails} ${summary.emails === 1 ? 'email' : 'emails'}`);
      if (summary.capped) toast.info(`Stopped at ${RUN_LIMITS.maxActions} changes for one run. Apply again for the rest.`);
      if (summary.failed > 0) toast.error(`${summary.failed} could not be fully changed. See the history below.`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setApplying(false);
    }
  };

  return (
    <li className="grid gap-2 border-b border-neutral-100 px-4 py-3 hover:bg-neutral-50 dark:border-neutral-900 dark:hover:bg-neutral-900">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{rule.rule.name}</p>
          <p className="truncate text-xs text-neutral-500">&ldquo;{rule.text}&rdquo;</p>
        </div>
        <label className="flex shrink-0 items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
          {rule.enabled ? 'On' : 'Off'}
          <input
            type="checkbox"
            role="switch"
            aria-label={`Turn ${rule.rule.name} ${rule.enabled ? 'off' : 'on'}`}
            checked={rule.enabled}
            onChange={(event) => toggle(event.target.checked)}
            className="h-4 w-4 accent-accent-600"
          />
        </label>
      </div>
      <RuleSummary rule={rule.rule} />
      <div className="flex gap-2">
        <Button size="sm" variant="outline" aria-expanded={testing} onClick={() => setTesting((open) => !open)}>
          {testing ? 'Hide test' : 'Test rule'}
        </Button>
        <Button size="sm" variant="ghost" aria-expanded={editing} onClick={() => setEditing((open) => !open)}>
          Edit
        </Button>
        <Button size="sm" variant="ghost" onClick={remove}>
          Delete
        </Button>
      </div>
      {editing && <RuleComposer editing={rule} onDone={() => setEditing(false)} />}
      {testing && <RulePreview rule={rule.rule} onApply={() => void apply()} applying={applying} />}
    </li>
  );
}
