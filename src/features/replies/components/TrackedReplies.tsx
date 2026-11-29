import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { formatFromNow } from '@/lib/format';
import { senderLabel } from '@/lib/sender';
import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { FlowRow } from '@/features/flow/components/FlowViewShell';
import { openEmail } from '@/features/flow/open-email';
import { buildNudgeDraft } from '@/features/flow/reminders';

type TrackedRepliesProps = {
  needs: Email[];
  awaiting: Email[];
};

type SectionProps = { title: string; children: ReactNode };

function Section({ title, children }: SectionProps) {
  return (
    <section aria-label={title}>
      <h2 className="border-b border-line-subtle bg-surface-muted px-4 py-1.5 text-xs font-medium text-ink-muted">{title}</h2>
      <ul>{children}</ul>
    </section>
  );
}

const recipientsOf = (email: Email): string => email.to.map((person) => senderLabel(person)).join(', ');

const nudge = (email: Email): void => {
  const to = email.to.map((person) => person.email).join(', ');
  useAppStore.getState().openCompose(buildNudgeDraft({ to, subject: email.subject }));
};

export function TrackedReplies({ needs, awaiting }: TrackedRepliesProps) {
  const age = (email: Email) => <span className="shrink-0 text-xs text-ink-muted">{formatFromNow(email.date)}</span>;

  return (
    <>
      {needs.length > 0 && (
        <Section title="Needs your reply">
          {needs.map((email) => (
            <FlowRow key={email.threadId} title={email.subject} detail={`From ${senderLabel(email.from)}`} status={age(email)}>
              <Button variant="outline" size="sm" onClick={() => openEmail(email)}>
                Open
              </Button>
            </FlowRow>
          ))}
        </Section>
      )}
      {awaiting.length > 0 && (
        <Section title="No reply yet">
          {awaiting.map((email) => (
            <FlowRow key={email.threadId} title={email.subject} detail={`To ${recipientsOf(email)}`} status={age(email)}>
              <Button variant="outline" size="sm" onClick={() => nudge(email)}>
                Nudge
              </Button>
              <Button variant="ghost" size="sm" onClick={() => openEmail(email)}>
                Open
              </Button>
            </FlowRow>
          ))}
        </Section>
      )}
    </>
  );
}
