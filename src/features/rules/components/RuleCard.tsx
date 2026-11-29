import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Switch } from '@/components/ui/switch';
import { plural } from '@/lib/plural';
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
  const [deleting, setDeleting] = useState(false);

  const toggle = (enabled: boolean): void => {
    setEnabled(rule.id, enabled).catch((error: unknown) => toast.error(errorMessage(error)));
  };

  const apply = async (): Promise<void> => {
    setApplying(true);
    try {
      const summary = await applyRuleNow(rule.id, voice.current);
      if (summary.emails === 0) toast.info('Nothing to change. Emails this rule already handled are skipped.');
      else toast.success(`Applied to ${plural(summary.emails, 'email')}`);
      if (summary.capped) toast.info(`Stopped at ${RUN_LIMITS.maxActions} changes for one run. Apply again for the rest.`);
      if (summary.failed > 0) toast.error(`${summary.failed} could not be fully changed. See the history below.`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setApplying(false);
    }
  };

  return (
    <li className="grid gap-2 border-b border-line-subtle px-4 py-3 hover:bg-hover">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{rule.rule.name}</p>
          <p className="truncate text-xs text-ink-muted">&ldquo;{rule.text}&rdquo;</p>
        </div>
        <label className="flex shrink-0 items-center gap-2 text-xs text-ink-muted">
          {rule.enabled ? 'On' : 'Off'}
          <Switch
            aria-label={`Turn ${rule.rule.name} ${rule.enabled ? 'off' : 'on'}`}
            checked={rule.enabled}
            onCheckedChange={toggle}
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
        <Button size="sm" variant="ghost" onClick={() => setDeleting(true)}>
          Delete
        </Button>
      </div>
      {editing && <RuleComposer editing={rule} onDone={() => setEditing(false)} />}
      {testing && <RulePreview rule={rule.rule} onApply={() => void apply()} applying={applying} />}
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={`Delete the rule "${rule.rule.name}"?`}
        description="Changes it already made stay in Gmail."
        confirmLabel="Delete"
        busyLabel="Deleting..."
        destructive
        onConfirm={() => removeRule(rule.id)}
        describeError={errorMessage}
      />
    </li>
  );
}
