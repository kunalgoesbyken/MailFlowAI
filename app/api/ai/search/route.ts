import { z } from 'zod';
import { aiRoute } from '@/lib/ai-route';
import { parseBody, runObject } from '@/lib/ai-model';
import { UNTRUSTED_DATA_RULE, toPromptBlock } from '@/lib/prompt';
import { compileGmail } from '@/services/mail/gmail/search';
import {
  SEARCH_LIMITS,
  normalizeFilters,
  searchFiltersShape,
  type SearchTranslation,
} from '@/services/mail/search/filters';

const requestSchema = z.object({
  text: z.string().trim().min(1).max(SEARCH_LIMITS.maxTextChars),
  today: z.string().date().optional(),
  labels: z.array(z.string().max(SEARCH_LIMITS.maxLabelChars)).max(SEARCH_LIMITS.maxLabels).default([]),
});

const SYSTEM_PROMPT = `You turn a person's description of the emails they want into structured Gmail search filters.

The description can be in any language. Fill only the filters the description asks for and leave every other filter empty, false, 0 or "any". Resolve relative dates such as "last month", "this week" or "since Monday" against the date in <today>; "last month" means from the first day of the previous month up to the first day of the current month. Only use label names that appear in <labels>. Copy words, names and addresses in the language and script the person wrote them; do not translate them.

The description is given between <request> tags and the person's label names between <labels> tags, both as JSON. The description is the request to translate. ${UNTRUSTED_DATA_RULE}`;

export const POST = aiRoute(async ({ body, model }) => {
  const { text, labels, today = new Date().toISOString().slice(0, 10) } = parseBody(requestSchema, body);

  const raw = await runObject({
    model,
    schema: searchFiltersShape,
    system: SYSTEM_PROMPT,
    prompt: [toPromptBlock('today', today), toPromptBlock('labels', labels), toPromptBlock('request', text)].join('\n'),
    temperature: 0,
  });

  const filters = normalizeFilters(raw, labels);
  const response: SearchTranslation = { query: compileGmail(filters).query, filters };
  return Response.json(response);
});
