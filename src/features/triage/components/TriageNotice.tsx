import { Button } from '@/components/ui/button';
import { LABEL_PREFIX } from '../categories';
import { useTriageStore } from '../store';

export function TriageNotice() {
  const setMode = useTriageStore((state) => state.setMode);

  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-neutral-200 bg-accent-50 px-4 py-2.5 text-sm dark:border-neutral-800 dark:bg-accent-600/10">
      <p className="min-w-0 flex-1 basis-80">
        <span className="font-medium">Sort your inbox with AI.</span> Each new email is classified into Needs reply,
        FYI, Newsletter, Receipt, Promo, Social or Calendar. The category is saved as a Gmail label named{' '}
        <code>{LABEL_PREFIX}&lt;Category&gt;</code>, which MailFlowAI creates in your Gmail and adds to your messages.
        The sender, subject and a short snippet are sent to the AI model. Nothing is stored on our servers, and you can
        turn this off at any time.
      </p>
      <div className="flex shrink-0 gap-2">
        <Button variant="outline" size="sm" onClick={() => setMode('off')}>
          Not now
        </Button>
        <Button size="sm" onClick={() => setMode('on')}>
          Turn on
        </Button>
      </div>
    </div>
  );
}
