import { useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/store';
import { labelService } from '@/features/triage/session';
import { useTriageStore } from '@/features/triage/store';
import { usesCategory } from '../match';
import { previewRule, type PreviewRow } from '../preview';
import { buildContext } from '../runner';
import { describeAction, describeCondition, type Rule } from '../schema';

const PREVIEW_ROWS = 50;

export function RuleSummary({ rule }: { rule: Rule }) {
  return (
    <div className="grid gap-1 text-xs text-neutral-600 dark:text-neutral-400">
      <p>
        <span className="font-medium text-neutral-900 dark:text-neutral-100">When {rule.match === 'all' ? 'all' : 'any'} of: </span>
        {rule.conditions.map(describeCondition).join(rule.match === 'all' ? ' and ' : ' or ')}
      </p>
      <p>
        <span className="font-medium text-neutral-900 dark:text-neutral-100">Then: </span>
        {rule.actions.map(describeAction).join(', ')}
      </p>
    </div>
  );
}

const usePreview = (rule: Rule): { rows: PreviewRow[]; scanned: number } => {
  const inbox = useAppStore((state) => state.emails.inbox);
  const account = useAppStore((state) => state.user?.emailAddress.toLowerCase() ?? '');
  const labelIndex = useTriageStore((state) => state.labelIndex);
  return useMemo(
    () => ({ rows: previewRule(rule, inbox, account, buildContext(Date.now(), labelIndex)), scanned: inbox.length }),
    [rule, inbox, account, labelIndex]
  );
};

type RulePreviewProps = {
  rule: Rule;
  onApply?: () => void;
  applying?: boolean;
};

export function RulePreview({ rule, onApply, applying = false }: RulePreviewProps) {
  const { rows, scanned } = usePreview(rule);
  const triageMode = useTriageStore((state) => state.mode);
  const needsCategories = usesCategory(rule);

  useEffect(() => {
    if (!needsCategories) return;
    labelService.load().catch((error: unknown) => {
      console.error('Category labels failed to load', error instanceof Error ? error.message : 'unknown');
    });
  }, [needsCategories]);

  return (
    <div className="grid gap-2">
      {needsCategories && triageMode !== 'on' && (
        <p className="text-xs text-amber-700 dark:text-amber-500">
          This rule uses AI sorting categories, but AI sorting is off. It only matches emails that already have a MailFlow category
          label.
        </p>
      )}
      <p className="text-xs text-neutral-500">
        Test run on the {scanned} {scanned === 1 ? 'email' : 'emails'} loaded in your inbox: {rows.length}{' '}
        {rows.length === 1 ? 'match' : 'matches'}. Nothing was changed.
      </p>
      {rows.length > 0 && (
        <ul className="max-h-72 overflow-y-auto rounded-md border border-neutral-200 dark:border-neutral-800">
          {rows.slice(0, PREVIEW_ROWS).map(({ email, effects }) => (
            <li key={email.id} className="border-b border-neutral-100 px-3 py-2 text-xs last:border-b-0 dark:border-neutral-900">
              <p className="truncate font-medium text-neutral-900 dark:text-neutral-100">{email.subject || '(no subject)'}</p>
              <p className="truncate text-neutral-500">From {email.from.name || email.from.email}</p>
              <p className="text-neutral-600 dark:text-neutral-400">{effects.join(' · ')}</p>
            </li>
          ))}
        </ul>
      )}
      {onApply && rows.length > 0 && (
        <Button variant="outline" size="sm" className="justify-self-start" disabled={applying} onClick={onApply}>
          {applying ? 'Applying...' : `Apply to ${rows.length === 1 ? 'this email' : `these ${rows.length} emails`} now`}
        </Button>
      )}
    </div>
  );
}
