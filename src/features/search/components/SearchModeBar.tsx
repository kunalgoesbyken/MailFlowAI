import { useEffect, useState, type FormEvent } from 'react';
import { Search, X } from 'lucide-react';
import { useAppStore } from '@/store';
import { isFolder } from '@/types/email';
import { plural } from '@/lib/plural';
import { Button } from '@/components/ui/button';
import { Tag } from '@/components/ui/chip';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { registerCommands } from '@/features/flow/commands';
import { getProviderId } from '@/features/flow/account';
import { FOLDER_META } from '@/features/mail/folders';
import { useCurrentFilters, useVisibleEmails } from '@/features/mail/list/useVisibleEmails';
import { useProviderCapabilities } from '@/features/mail/useProviderCapabilities';
import { SEARCH_LIMITS } from '@/services/mail/search/filters';
import { notAppliedText, toFilterChips } from '../filter-chips';
import { nativeQueryOf } from '../native-query';
import { cancelTranslation, loadMoreResults, openAiSearch, runFilters, runQuery, scopeTitle } from '../run';
import { useSearchStore, type SearchDraft } from '../store';

const BAR_CLASS = 'flex items-center gap-2 border-b border-line bg-surface-muted px-4 py-2 text-sm';

const NOTE_CLASS = 'w-full text-xs text-ink-muted';

function ChipsDraftBar({ draft }: { draft: SearchDraft }) {
  const submit = (event: FormEvent): void => {
    event.preventDefault();
    void runFilters(draft.filters, draft.text);
  };

  return (
    <form onSubmit={submit} className={`${BAR_CLASS} flex-wrap`} aria-label="Review the search">
      <p className={NOTE_CLASS}>
        {draft.isFallback
          ? 'The AI found no filters in that description, so this runs as a plain search.'
          : `Search built from "${draft.text}". Check it, then run it.`}
      </p>
      <ul aria-label="Search filters" className="flex min-w-0 flex-1 flex-wrap gap-1.5">
        {toFilterChips(draft.filters).map((chip) => (
          <li key={chip.field} className="flex max-w-full">
            <Tag name={chip.text} className="max-w-full" />
          </li>
        ))}
      </ul>
      <Button type="submit" size="sm">
        <Search />
        Search
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={cancelTranslation}>
        Cancel
      </Button>
    </form>
  );
}

function NativeDraftBar({ draft, nativeQuery }: { draft: SearchDraft; nativeQuery: string }) {
  const [query, setQuery] = useState(draft.isFallback ? draft.text : nativeQuery);

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    if (query.trim()) void runQuery(query);
  };

  return (
    <form onSubmit={submit} className={`${BAR_CLASS} flex-wrap`} aria-label="Review the Gmail search">
      <p className={NOTE_CLASS}>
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

function DraftBar({ draft }: { draft: SearchDraft }) {
  const { nativeSearch } = useProviderCapabilities();
  const nativeQuery = nativeSearch ? nativeQueryOf(getProviderId(), draft.filters) : null;
  return nativeQuery === null ? <ChipsDraftBar draft={draft} /> : <NativeDraftBar draft={draft} nativeQuery={nativeQuery} />;
}

export function SearchModeBar() {
  const translating = useSearchStore((state) => state.translating);
  const draft = useSearchStore((state) => state.draft);
  const running = useSearchStore((state) => state.running);
  const active = useSearchStore((state) => state.active);
  const isSearchMode = useAppStore((state) => state.search.isSearchMode);
  const resultCount = useAppStore((state) => state.search.results.length);
  const clearSearch = useAppStore((state) => state.clearSearch);
  const { nativeSearch } = useProviderCapabilities();
  const view = useAppStore((state) => state.currentView);
  const typedQuery = useCurrentFilters().query?.trim();
  const typedCount = useVisibleEmails().length;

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
        <Spinner className="text-ink-muted" />
        <span className="min-w-0 flex-1 truncate">Building a {nativeSearch ? 'Gmail ' : ''}search for &ldquo;{translating}&rdquo;</span>
        <Button variant="ghost" size="sm" onClick={cancelTranslation}>
          Cancel
        </Button>
      </div>
    );
  }

  if (draft) return <DraftBar key={draft.text} draft={draft} />;

  if (running) {
    return (
      <div className={BAR_CLASS} role="status">
        <Spinner className="text-ink-muted" />
        <span className="min-w-0 flex-1 truncate">Searching {scopeTitle(running)}</span>
      </div>
    );
  }

  if (!isSearchMode && typedQuery && isFolder(view)) {
    return (
      <div className={BAR_CLASS}>
        <span className="min-w-0 flex-1 truncate">
          <bdi className="font-medium">{`Results for “${typedQuery}”`}</bdi>
          <span className="text-ink-muted">{` in ${FOLDER_META[view].title} · ${plural(typedCount, 'message')}`}</span>
        </span>
      </div>
    );
  }

  if (!isSearchMode) return null;

  return (
    <div className={BAR_CLASS}>
      <span className="min-w-0 flex-1 truncate">
        <span className="font-medium">{active ? scopeTitle(active.scope) : 'Search results'}</span>
        <span className="text-ink-muted">
          {' '}
          &middot; {plural(resultCount, 'message')}
          {active?.nextPageToken ? ` loaded, more ${nativeSearch ? 'in Gmail' : 'available'}` : ''}
          {active?.ignored.length ? ` · ${notAppliedText(active.ignored)}` : ''}
        </span>
      </span>
      {active?.nextPageToken && (
        <Button variant="outline" size="sm" loading={active.loadingMore} onClick={() => void loadMoreResults()}>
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
