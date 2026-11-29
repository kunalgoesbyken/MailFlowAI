import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Loader2, WandSparkles } from 'lucide-react';
import { Input } from '@/components/ui/input';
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
    <form role="search" onSubmit={submit} className="relative flex-1">
      <WandSparkles className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-accent-600" />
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
        className="pl-9 pr-9"
      />
      {translating && (
        <Loader2 aria-label="Building search" className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-neutral-400" />
      )}
    </form>
  );
}
