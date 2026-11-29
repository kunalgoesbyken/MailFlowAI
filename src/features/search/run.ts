import { toast } from 'sonner';
import { z } from 'zod';
import { useAppStore } from '@/store';
import { aiPost, isAiBusy } from '@/lib/ai-client';
import { describeAiError } from '@/lib/ai-error-message';
import { toastError } from '@/lib/error-message';
import { isDemoMode } from '@/features/demo/is-demo';
import { getCapabilities, getMailProvider } from '@/features/flow/mail-service';
import { appendPage } from '@/store/folder-pages';
import { isFolder, type Email, type FolderPage } from '@/types/email';
import { EMPTY_FILTERS, hasFilters } from '@/services/mail/search/empty-filters';
import {
  SEARCH_LIMITS,
  normalizeFilters,
  searchFiltersShape,
  type SearchField,
  type SearchFilters,
} from '@/services/mail/search/filters';
import type { Page } from '@/services/mail/types';
import { activeLabelId, isSameScope, useSearchStore, type ActiveSearch, type SearchScope } from './store';

const RESULT_PAGE_SIZE = 50;
const aiUnavailable = (nativeSearch: boolean, error: unknown): string => {
  const plainSearch = `a plain ${nativeSearch ? 'Gmail ' : ''}search`;
  return isAiBusy(error)
    ? `${describeAiError(error)} This ran as ${plainSearch}.`
    : `AI search is unavailable right now, so this ran as ${plainSearch}.`;
};

let latestRun = 0;
let latestTranslation = 0;

const translationSchema = z.object({ filters: searchFiltersShape });

type LoadedPage = FolderPage & { ignored: SearchField[] };

const toLoadedPage = ({ items, cursor }: Page<Email>, ignored: SearchField[] = []): LoadedPage => ({
  emails: items,
  nextPageToken: cursor,
  ignored,
});

const loadPage = async (scope: SearchScope, cursor?: string): Promise<LoadedPage> => {
  const { reader } = await getMailProvider();
  const request = { limit: RESULT_PAGE_SIZE, cursor };
  if (scope.kind === 'label') return toLoadedPage(await reader.list({ kind: 'label', id: scope.labelId }, request));
  if (scope.kind === 'query') return toLoadedPage(await reader.searchNative(scope.query, request));
  const { ignored, ...page } = await reader.search(scope.filters, request);
  return toLoadedPage(page, ignored);
};

const showList = (): void => {
  const app = useAppStore.getState();
  if (!isFolder(app.currentView)) app.setCurrentView('inbox');
  app.setSelectedEmailId(null);
};

export const scopeTitle = (scope: SearchScope): string => {
  if (scope.kind === 'label') return `Label: ${scope.name}`;
  return scope.kind === 'query' ? scope.query : scope.title;
};

const runScope = async (scope: SearchScope): Promise<void> => {
  const run = ++latestRun;
  const search = useSearchStore.getState();
  search.setRunning(scope);
  search.setDraft(null);

  try {
    const page = await loadPage(scope);
    if (run !== latestRun) return;

    showList();
    useAppStore.getState().setSearchResults(page.emails, scopeTitle(scope));
    useSearchStore
      .getState()
      .setActive({ scope, nextPageToken: page.nextPageToken, loadingMore: false, ignored: page.ignored });
  } catch (error) {
    if (run !== latestRun) return;
    toastError(error, 'Search failed');
  } finally {
    if (run === latestRun) useSearchStore.getState().setRunning(null);
  }
};

export const loadMoreResults = async (): Promise<void> => {
  const search = useSearchStore.getState();
  const { active } = search;
  if (!active?.nextPageToken || active.loadingMore) return;
  const run = latestRun;
  search.setActive({ ...active, loadingMore: true });

  const current = (): ActiveSearch | null => {
    const latest = useSearchStore.getState().active;
    return run === latestRun && latest && isSameScope(latest.scope, active.scope) ? latest : null;
  };

  const settle = (nextPageToken: string | null): void => {
    const latest = current();
    if (latest) useSearchStore.getState().setActive({ ...latest, nextPageToken, loadingMore: false });
  };

  try {
    const page = await loadPage(active.scope, active.nextPageToken);
    if (!current()) return;
    const app = useAppStore.getState();
    const merged = appendPage({ emails: app.search.results, nextPageToken: active.nextPageToken }, page);
    app.setSearchResults(merged.emails, app.search.query);
    settle(merged.nextPageToken);
  } catch (error) {
    if (!current()) return;
    toastError(error, 'Could not load more results');
    settle(active.nextPageToken);
  }
};

export const renameLabelSearch = (labelId: string, name: string): void => {
  const { active, setActive } = useSearchStore.getState();
  if (!active || activeLabelId(active) !== labelId) return;
  setActive({ ...active, scope: { kind: 'label', labelId, name } });
};

export const endLabelSearch = (labelId: string): void => {
  if (activeLabelId(useSearchStore.getState().active) === labelId) useAppStore.getState().clearSearch();
};

export const openAiSearch = (): void => {
  showList();
  useSearchStore.getState().focusAiSearch();
};

const wordsFilters = (text: string): SearchFilters => normalizeFilters({ ...EMPTY_FILTERS, words: [text] }, []);

export const runFilters = (filters: SearchFilters, title: string): Promise<void> =>
  runScope({ kind: 'filters', filters, title });

export const runQuery = (query: string): Promise<void> => {
  const text = query.trim();
  if (getCapabilities().nativeSearch) return runScope({ kind: 'query', query: text });
  return runFilters(wordsFilters(text), text);
};

export const filterByLabel = (labelId: string, name: string): Promise<void> => {
  const scope: SearchScope = { kind: 'label', labelId, name };
  if (isSameScope(useSearchStore.getState().active?.scope ?? null, scope) && useAppStore.getState().search.isSearchMode) {
    useAppStore.getState().clearSearch();
    return Promise.resolve();
  }
  return runScope(scope);
};

const today = (): string => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

export const translateSearch = async (rawText: string, labels: string[]): Promise<void> => {
  const text = rawText.trim().slice(0, SEARCH_LIMITS.maxTextChars);
  if (!text) return;

  const translation = ++latestTranslation;
  const search = useSearchStore.getState();
  search.setTranslating(text);
  search.setDraft(null);

  const knownLabels = labels.slice(0, SEARCH_LIMITS.maxLabels);
  const { searchFields, categories, nativeSearch } = getCapabilities();

  try {
    const result = await aiPost(
      '/api/ai/search',
      { text, today: today(), ...(isDemoMode() ? { labels: knownLabels } : {}), searchFields, categories },
      undefined,
      translationSchema
    );
    if (translation !== latestTranslation) return;
    const filters = normalizeFilters(result.filters, knownLabels);
    const isFallback = !hasFilters(filters);
    useSearchStore.getState().setDraft({ text, filters: isFallback ? wordsFilters(text) : filters, isFallback });
  } catch (error) {
    if (translation !== latestTranslation) return;
    toast.info(aiUnavailable(nativeSearch, error));
    await runQuery(text);
  } finally {
    if (translation === latestTranslation) useSearchStore.getState().setTranslating(null);
  }
};

export const cancelTranslation = (): void => {
  latestTranslation++;
  const search = useSearchStore.getState();
  search.setTranslating(null);
  search.setDraft(null);
};
