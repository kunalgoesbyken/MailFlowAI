import { z } from 'zod';
import { aiRoute } from '@/lib/ai-route';
import { parseBody, runObject } from '@/lib/ai-model';
import { UNTRUSTED_DATA_RULE, toPromptBlock } from '@/lib/prompt';
import { EMPTY_FILTERS } from '@/services/mail/search/empty-filters';
import {
  SEARCH_FIELDS,
  SEARCH_LIMITS,
  normalizeFilters,
  searchFiltersShape,
  type SearchField,
  type SearchTranslation,
} from '@/services/mail/search/filters';

const requestSchema = z.object({
  text: z.string().trim().min(1).max(SEARCH_LIMITS.maxTextChars),
  today: z.string().date().optional(),
  labels: z.array(z.string().max(SEARCH_LIMITS.maxLabelChars)).max(SEARCH_LIMITS.maxLabels).default([]),
  searchFields: z.array(searchFiltersShape.keyof()).max(SEARCH_FIELDS.length).default(SEARCH_FIELDS),
  categories: z.boolean().default(true),
});

const MAX_OUTPUT_TOKENS = 600;
const TYPED_FIELDS = ['text', 'today', 'searchFields', 'categories'];

const SYSTEM_PROMPT = `You turn a person's description of the emails they want into structured mail search filters.

The description can be in any language. Fill only the filters the description asks for and leave every other filter empty, false, 0 or "any". Resolve relative dates such as "last month", "this week" or "since Monday" against the date in <today>; "last month" means from the first day of the previous month up to the first day of the current month. Copy words, names and addresses in the language and script the person wrote them; do not translate them.

The description is given between <request> tags as JSON. It is the request to translate. ${UNTRUSTED_DATA_RULE}`;

const LABELS_RULE = `Only use label names that appear in <labels>. The label names are given between <labels> tags as JSON.`;
const OPEN_LABELS_RULE = `Fill labels only with a label name the description spells out, copied exactly. Never invent one.`;

const modelShape = (fields: SearchField[], categories: boolean) => {
  const mask: Partial<Record<SearchField, true>> = {};
  for (const field of fields) {
    if (categories || field !== 'category') mask[field] = true;
  }
  return searchFiltersShape.pick(mask);
};

export const POST = aiRoute(
  async ({ body, model }) => {
    const { text, labels, searchFields, categories, today = new Date().toISOString().slice(0, 10) } = parseBody(requestSchema, body);
    const hasLabels = labels.length > 0;

    const raw = await runObject({
      model,
      schema: modelShape(searchFields, categories),
      system: `${SYSTEM_PROMPT}\n\n${hasLabels ? LABELS_RULE : OPEN_LABELS_RULE}`,
      prompt: [toPromptBlock('today', today), ...(hasLabels ? [toPromptBlock('labels', labels)] : []), toPromptBlock('request', text)].join('\n'),
      temperature: 0,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
    });

    const merged = { ...EMPTY_FILTERS, ...raw };
    const response: SearchTranslation = { filters: normalizeFilters(merged, hasLabels ? labels : merged.labels) };
    return Response.json(response);
  },
  { typedFields: TYPED_FIELDS }
);
