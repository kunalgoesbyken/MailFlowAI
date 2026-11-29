import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Loader2, WandSparkles } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { SEARCH_FIELD_CLASS } from '@/features/mail/filter/SearchPill';
import { useLabelsStore } from '@/features/labels/store';
import { SEARCH_INPUT_ID } from '@/features/mail/filter/SearchInput';
import { SEARCH_LIMITS } from '@/services/mail/search/filters';
import { translateSearch } from '../run';
import { useSearchStore } from '../store';

const PALETTE_FOCUS_DELAY_MS = 50;

export function AiSearchInput() {
  const [text, setText] = useState('');
  const focusNonce = useSearchStore((state) => state.focusNonce);
  const translating = useSearchStore((state) => state.translating);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => inputRef.current?.focus(), PALETTE_FOCUS_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [focusNonce]);

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    const labels = useLabelsStore
      .getState()
      .labels.filter((label) => label.type === 'user')
      .map((label) => label.name);
    void translateSearch(text, labels);
  };

  return (
    <form role="search" onSubmit={submit} className="relative flex min-w-0 flex-1 items-center self-stretch">
      <WandSparkles aria-hidden className="mx-3 size-5 shrink-0 text-accent-600 max-md:hidden" />
      <Input
        ref={inputRef}
        id={SEARCH_INPUT_ID}
        type="text"
        value={text}
        maxLength={SEARCH_LIMITS.maxTextChars}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => event.key === 'Escape' && event.currentTarget.blur()}
        placeholder="Describe it: invoices from Acme last month with attachments"
        aria-label="Describe the mail you want to find"
        className={`${SEARCH_FIELD_CLASS} min-w-0`}
      />
      {translating && <Loader2 aria-label="Building search" className="mr-2 size-5 shrink-0 animate-spin text-neutral-600 dark:text-neutral-500" />}
    </form>
  );
}
