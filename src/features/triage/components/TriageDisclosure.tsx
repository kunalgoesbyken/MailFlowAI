import { CATEGORY_NAME_LIST, LABEL_PREFIX, TRIAGE_LIMITS } from '../categories';

export function TriageDisclosure() {
  return (
    <p className="text-xs text-ink-muted">
      Pressing Sort inbox classifies each unsorted email into {CATEGORY_NAME_LIST} and saves the category as a Gmail label named{' '}
      <code>{LABEL_PREFIX}&lt;Category&gt;</code>, which MailFlowAI creates in your Gmail. The sender, subject and a short snippet go to
      the AI model, and nothing is stored on our servers. Each batch of up to {TRIAGE_LIMITS.maxBatch} emails uses one AI credit, and
      nothing is sorted until you press the button. Turning it off keeps the labels you already have.
    </p>
  );
}
