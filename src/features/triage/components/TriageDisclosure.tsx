import { useUsesCredits } from '@/features/local-ai/useUsesCredits';
import { CATEGORY_NAME_LIST, LABEL_PREFIX } from '../categories';

export function TriageDisclosure() {
  const usesCredits = useUsesCredits();
  return (
    <p className="text-xs text-ink-muted">
      Pressing Sort inbox classifies each unsorted email into {CATEGORY_NAME_LIST} and saves the category as a Gmail label named{' '}
      <code>{LABEL_PREFIX}&lt;Category&gt;</code>, which MailFlowAI creates in your Gmail. Mail that Gmail has already sorted, mailing
      lists and calendar invitations are labeled on your device without AI.{' '}
      {usesCredits
        ? 'For the rest, the sender, subject and a short snippet go to the AI model, and nothing is stored on our servers. One run uses one AI credit however many emails it sorts, and none when no email needs AI.'
        : 'For the rest, the sender, subject and a short snippet go to the AI built into your browser, so your mail never leaves your device. It uses no credits.'}{' '}
      Nothing is sorted until you press the button. Turning it off keeps the labels you already have.
    </p>
  );
}
