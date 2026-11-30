import { z } from 'zod';
import { toPromptBlock } from '@/lib/prompt';
import { runLocal } from '@/features/local-ai/run';
import type { AiTask } from '@/features/local-ai/task';
import { EMPTY_FILTERS } from '@/services/mail/search/empty-filters';
import { normalizeFilters, searchFiltersShape, type SearchField, type SearchFilters } from '@/services/mail/search/filters';
import { SEARCH_SYSTEM_PROMPT, searchModelShape } from './prompt';

export type SearchRequest = { text: string; today: string; labels: string[]; searchFields: readonly SearchField[]; categories: boolean };

type SearchResult = { filters: SearchFilters };

const localSearch = async ({ text, today, labels, searchFields, categories }: SearchRequest, signal?: AbortSignal): Promise<SearchResult> => {
  const raw = await runLocal({
    system: SEARCH_SYSTEM_PROMPT,
    schema: searchModelShape(searchFields, categories),
    prompt: [toPromptBlock('today', today), toPromptBlock('labels', labels), toPromptBlock('request', text)].join('\n'),
    signal,
  });
  return { filters: normalizeFilters({ ...EMPTY_FILTERS, ...raw }, labels) };
};

export const searchTask: AiTask<SearchRequest, SearchResult> = {
  path: '/api/ai/search',
  response: z.object({ filters: searchFiltersShape }),
  local: localSearch,
  serverBody: ({ text, today, searchFields, categories }) => ({ text, today, searchFields, categories }),
};
