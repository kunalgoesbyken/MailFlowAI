import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { plural } from '@/lib/plural';
import { senderLabel } from '@/lib/sender';
import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { labelService } from '@/features/triage/session';
import { useTriageStore } from '@/features/triage/store';
import { NO_FIRST_TIME_SENDERS, loadFirstTimeSenders } from '../first-time';
import { usesCategory, usesFirstTimeSender } from '../match';
import { previewRule, type PreviewRow } from '../preview';
import { buildContext } from '../runner';
import { describeAction, describeCondition, type Rule } from '../schema';

const PREVIEW_ROWS = 50;

export function RuleSummary({ rule }: { rule: Rule }) {
  return (
    <div className="grid gap-1 text-xs text-ink-muted">
      <p>
        <span className="font-medium text-ink">When {rule.match === 'all' ? 'all' : 'any'} of: </span>
        {rule.conditions.map(describeCondition).join(rule.match === 'all' ? ' and ' : ' or ')}
      </p>
      <p>
        <span className="font-medium text-ink">Then: </span>
        {rule.actions.map(describeAction).join(', ')}
      </p>
    </div>
  );
}

const useFirstTimeSenders = (rule: Rule, inbox: readonly Email[], account: string): ReadonlySet<string> | null => {
  const needed = usesFirstTimeSender(rule);
  const [found, setFound] = useState<ReadonlySet<string> | null>(null);

  useEffect(() => {
    if (!needed) return;
    let cancelled = false;
    loadFirstTimeSenders(inbox, account, Date.now())
      .catch((error: unknown) => {
        console.error('First-time sender check failed', error instanceof Error ? error.message : 'unknown');
        return NO_FIRST_TIME_SENDERS;
      })
      .then((senders) => {
        if (!cancelled) setFound(senders);
      });
    return () => {
      cancelled = true;
    };
  }, [needed, inbox, account]);

  if (!needed) return NO_FIRST_TIME_SENDERS;
  return found;
};

const usePreview = (rule: Rule): { rows: PreviewRow[]; scanned: number; checking: boolean } => {
  const inbox = useAppStore((state) => state.emails.inbox);
  const account = useAppStore((state) => state.user?.emailAddress.toLowerCase() ?? '');
  const labelIndex = useTriageStore((state) => state.labelIndex);
  const firstTimeSenders = useFirstTimeSenders(rule, inbox, account);
  return useMemo(
    () => ({
      rows: previewRule(rule, inbox, account, buildContext(Date.now(), labelIndex, firstTimeSenders ?? NO_FIRST_TIME_SENDERS)),
      scanned: inbox.length,
      checking: firstTimeSenders === null,
    }),
    [rule, inbox, account, labelIndex, firstTimeSenders]
  );
};

type RulePreviewProps = {
  rule: Rule;
  onApply?: () => void;
  applying?: boolean;
};

export function RulePreview({ rule, onApply, applying = false }: RulePreviewProps) {
  const { rows, scanned, checking } = usePreview(rule);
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
        <p className="text-xs text-warning">
          This rule uses AI sorting categories, but AI sorting is off. It only matches emails that already have a MailFlow category
          label.
        </p>
      )}
      {checking && <p className="text-xs text-ink-muted">Checking your sent mail for first-time senders...</p>}
      <p className="text-xs text-ink-muted">
        Test run on the {plural(scanned, 'email')} loaded in your inbox: {plural(rows.length, 'match', 'matches')}. Nothing was
        changed.
      </p>
      {rows.length > 0 && (
        <ul className="max-h-72 overflow-y-auto rounded-md border border-line">
          {rows.slice(0, PREVIEW_ROWS).map(({ email, effects }) => (
            <li key={email.id} className="border-b border-line-subtle px-3 py-2 text-xs last:border-b-0">
              <p className="truncate font-medium text-ink">{email.subject || '(no subject)'}</p>
              <p className="truncate text-ink-muted">From {senderLabel(email.from)}</p>
              <p className="text-ink-muted">{effects.join(' · ')}</p>
            </li>
          ))}
        </ul>
      )}
      {onApply && rows.length > 0 && (
        <Button variant="outline" size="sm" className="justify-self-start" disabled={applying} onClick={onApply}>
          {applying ? 'Applying...' : `Apply to ${rows.length === 1 ? 'this email' : `these ${plural(rows.length, 'email')}`} now`}
        </Button>
      )}
    </div>
  );
}
