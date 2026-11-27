import { toast } from 'sonner';
import { useAppStore } from '@/store';
import { aiPost } from '@/lib/ai-client';
import { getMailService } from '@/features/flow/mail-service';
import type { ViewType } from '@/types/email';
import { SEARCH_LIMITS, type SearchTranslation } from './filters';
import { isSameScope, useSearchStore, type SearchScope } from './store';

export const RESULT_LIMIT = 50;
const LIST_VIEWS: ViewType[] = ['inbox', 'sent'];
const AI_UNAVAILABLE = 'AI search is unavailable right now, so this ran as a plain Gmail search.';

let latestRun = 0;
let latestTranslation = 0;

const loadMessages = async (scope: SearchScope) => {
  const gmail = await getMailService();
  const page =
    scope.kind === 'label'
      ? await gmail.listMessages([scope.labelId], RESULT_LIMIT)
      : await gmail.searchMessages(scope.query, RESULT_LIMIT);
  const ids = (page.messages ?? []).map((message) => message.id);
  const messages = ids.length ? await gmail.getBatchMessages(ids) : [];
  return messages.map((message) => gmail.parseMessage(message));
};

const showList = (): void => {
  const app = useAppStore.getState();
  if (!LIST_VIEWS.includes(app.currentView)) app.setCurrentView('inbox');
  app.setSelectedEmailId(null);
};

export const scopeTitle = (scope: SearchScope): string => (scope.kind === 'label' ? `Label: ${scope.name}` : scope.query);

export const runScope = async (scope: SearchScope): Promise<void> => {
  const run = ++latestRun;
  const search = useSearchStore.getState();
  search.setRunning(scope);
  search.setDraft(null);

  try {
    const results = await loadMessages(scope);
    if (run !== latestRun) return;

    showList();
    useAppStore.getState().setSearchResults(results, scopeTitle(scope));
    useSearchStore.getState().setScope(scope);
  } catch (error) {
    if (run !== latestRun) return;
    toast.error(error instanceof Error ? error.message : 'Search failed');
  } finally {
    if (run === latestRun) useSearchStore.getState().setRunning(null);
  }
};

export const openAiSearch = (): void => {
  showList();
  useSearchStore.getState().focusAiSearch();
};

export const runQuery = (query: string): Promise<void> => runScope({ kind: 'query', query: query.trim() });

export const filterByLabel = (labelId: string, name: string): Promise<void> => {
  const scope: SearchScope = { kind: 'label', labelId, name };
  if (isSameScope(useSearchStore.getState().scope, scope) && useAppStore.getState().search.isSearchMode) {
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
