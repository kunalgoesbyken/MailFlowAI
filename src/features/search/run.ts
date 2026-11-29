import { toast } from 'sonner';
import { useAppStore } from '@/store';
import { aiPost } from '@/lib/ai-client';
import { getMailService } from '@/features/flow/mail-service';
import type { Email, ViewType } from '@/types/email';
import { SEARCH_LIMITS, type SearchTranslation } from './filters';
import { activeLabelId, isSameScope, useSearchStore, type ActiveSearch, type SearchScope } from './store';

const RESULT_PAGE_SIZE = 50;
const LIST_VIEWS: ViewType[] = ['inbox', 'sent'];
const AI_UNAVAILABLE = 'AI search is unavailable right now, so this ran as a plain Gmail search.';

let latestRun = 0;
let latestTranslation = 0;

type ResultPage = { emails: Email[]; nextPageToken: string | null };

const loadPage = async (scope: SearchScope, pageToken?: string): Promise<ResultPage> => {
  const gmail = await getMailService();
  const page =
    scope.kind === 'label'
      ? await gmail.listMessages([scope.labelId], RESULT_PAGE_SIZE, pageToken)
      : await gmail.searchMessages(scope.query, RESULT_PAGE_SIZE, pageToken);
  const ids = (page.messages ?? []).map((message) => message.id);
  const messages = ids.length ? await gmail.getBatchMessages(ids) : [];
  return { emails: messages.map((message) => gmail.parseMessage(message)), nextPageToken: page.nextPageToken ?? null };
};

export const appendUnseen = (current: readonly Email[], incoming: readonly Email[]): Email[] => {
  const seen = new Set(current.map((email) => email.id));
  return [...current, ...incoming.filter((email) => !seen.has(email.id))];
};

const showList = (): void => {
  const app = useAppStore.getState();
  if (!LIST_VIEWS.includes(app.currentView)) app.setCurrentView('inbox');
  app.setSelectedEmailId(null);
};

export const scopeTitle = (scope: SearchScope): string => (scope.kind === 'label' ? `Label: ${scope.name}` : scope.query);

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
    useSearchStore.getState().setActive({ scope, nextPageToken: page.nextPageToken, loadingMore: false });
  } catch (error) {
    if (run !== latestRun) return;
    toast.error(error instanceof Error ? error.message : 'Search failed');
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
    app.setSearchResults(appendUnseen(app.search.results, page.emails), app.search.query);
    settle(page.nextPageToken);
  } catch (error) {
    if (!current()) return;
    toast.error(error instanceof Error ? error.message : 'Could not load more results');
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

export const runQuery = (query: string): Promise<void> => runScope({ kind: 'query', query: query.trim() });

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

  try {
    const result = await aiPost<SearchTranslation>('/api/ai/search', {
      text,
      today: today(),
      labels: labels.slice(0, SEARCH_LIMITS.maxLabels),
    });
    if (translation !== latestTranslation) return;
    if (!result.query) {
      useSearchStore.getState().setDraft({ text, query: text, isFallback: true });
      return;
    }
    useSearchStore.getState().setDraft({ text, query: result.query, isFallback: false });
  } catch {
    if (translation !== latestTranslation) return;
    toast.info(AI_UNAVAILABLE);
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
