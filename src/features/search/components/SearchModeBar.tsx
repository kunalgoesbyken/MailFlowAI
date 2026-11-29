import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { useAppStore } from '@/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { registerCommands } from '@/features/flow/commands';
import { SEARCH_LIMITS } from '@/services/mail/search/filters';
import { cancelTranslation, loadMoreResults, openAiSearch, runQuery, scopeTitle } from '../run';
import { useSearchStore, type SearchDraft } from '../store';

const BAR_CLASS =
  'flex items-center gap-2 border-b border-neutral-200 bg-neutral-50 px-4 py-2 text-sm dark:border-neutral-800 dark:bg-neutral-900/60';

function DraftBar({ draft }: { draft: SearchDraft }) {
  const [query, setQuery] = useState(draft.query);

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    if (query.trim()) void runQuery(query);
  };

  return (
    <form onSubmit={submit} className={`${BAR_CLASS} flex-wrap`} aria-label="Review the Gmail search">
      <p className="w-full text-xs text-neutral-500">
        {draft.isFallback
          ? 'The AI found no filters in that description, so this runs as a plain Gmail search. Edit it if you like.'
          : `Gmail search built from "${draft.text}". Check or edit it, then run it.`}
      </p>
      <Input
        autoFocus
        value={query}
        maxLength={SEARCH_LIMITS.maxQueryChars}
        onChange={(event) => setQuery(event.target.value)}
        aria-label="Gmail search query"
        className="min-w-0 flex-1 font-mono text-xs"
      />
      <Button type="submit" size="sm" disabled={!query.trim()}>
        <Search />
        Search
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={cancelTranslation}>
        Cancel
      </Button>
    </form>
  );
}

export function SearchModeBar() {
  const translating = useSearchStore((state) => state.translating);
  const draft = useSearchStore((state) => state.draft);
  const running = useSearchStore((state) => state.running);
  const active = useSearchStore((state) => state.active);
  const isSearchMode = useAppStore((state) => state.search.isSearchMode);
  const resultCount = useAppStore((state) => state.search.results.length);
  const clearSearch = useAppStore((state) => state.clearSearch);

  useEffect(
    () =>
      registerCommands([
        {
          id: 'ai-search',
          title: 'Search with AI',
          group: 'Search',
          keywords: ['find', 'natural language', 'query', 'filter'],
          isAvailable: () => useAppStore.getState().isAuthenticated,
          run: openAiSearch,
        },
        {
          id: 'clear-search',
          title: 'Clear search or label filter',
          group: 'Search',
          isAvailable: () => useAppStore.getState().search.isSearchMode,
          run: () => useAppStore.getState().clearSearch(),
        },
      ]),
    []
  );

  if (translating) {
    return (
      <div className={BAR_CLASS} role="status">
        <Loader2 className="h-4 w-4 animate-spin text-neutral-400" />
        <span className="min-w-0 flex-1 truncate">Building a Gmail search for &ldquo;{translating}&rdquo;</span>
        <Button variant="ghost" size="sm" onClick={cancelTranslation}>
          Cancel
        </Button>
      </div>
    );
  }

  if (draft) return <DraftBar key={draft.query} draft={draft} />;

  if (running) {
    return (
      <div className={BAR_CLASS} role="status">
        <Loader2 className="h-4 w-4 animate-spin text-neutral-400" />
        <span className="min-w-0 flex-1 truncate">Searching {scopeTitle(running)}</span>
      </div>
    );
  }

  if (!isSearchMode) return null;

  return (
    <div className={BAR_CLASS}>
      <span className="min-w-0 flex-1 truncate">
        <span className="font-medium">{active ? scopeTitle(active.scope) : 'Search results'}</span>
        <span className="text-neutral-500">
          {' '}
          &middot; {resultCount === 1 ? '1 message' : `${resultCount} messages`}
          {active?.nextPageToken ? ' loaded, more in Gmail' : ''}
        </span>
      </span>
      {active?.nextPageToken && (
        <Button variant="outline" size="sm" disabled={active.loadingMore} onClick={() => void loadMoreResults()}>
          {active.loadingMore && <Loader2 className="animate-spin" />}
          Load more
        </Button>
      )}
      <Button variant="ghost" size="sm" onClick={clearSearch} aria-label="Clear search">
        <X />
        Clear
      </Button>
    </div>
  );
}
