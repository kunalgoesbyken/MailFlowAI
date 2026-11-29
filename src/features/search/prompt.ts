import { UNTRUSTED_DATA_RULE } from '@/lib/prompt';
import { searchFiltersShape, type SearchField } from '@/services/mail/search/filters';

export const SEARCH_SYSTEM_PROMPT = `You turn a person's description of the emails they want into structured mail search filters.

The description can be in any language. Fill only the filters the description asks for and leave every other filter empty, false, 0 or "any". Resolve relative dates such as "last month", "this week" or "since Monday" against the date in <today>; "last month" means from the first day of the previous month up to the first day of the current month. Only use label names that appear in <labels>. Copy words, names and addresses in the language and script the person wrote them; do not translate them.

The description is given between <request> tags and the person's label names between <labels> tags, both as JSON. The description is the request to translate. ${UNTRUSTED_DATA_RULE}`;

export const searchModelShape = (fields: readonly SearchField[], categories: boolean) => {
  const mask: Partial<Record<SearchField, true>> = {};
  for (const field of fields) {
    if (categories || field !== 'category') mask[field] = true;
  }
  return searchFiltersShape.pick(mask);
};
