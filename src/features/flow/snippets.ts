import { foldText } from '@/lib/text-fold';

export type Snippet = {
  id: string;
  trigger: string;
  body: string;
};

export type SnippetDraft = Pick<Snippet, 'trigger' | 'body'>;

export const TRIGGER_PREFIX = ';';

const hasWhitespace = (value: string) => [...value].some((char) => char.trim() === '');

export const normalizeTrigger = (raw: string): string => {
  const trigger = foldText(raw.trim());
  return trigger.startsWith(TRIGGER_PREFIX) ? trigger : `${TRIGGER_PREFIX}${trigger}`;
};

export const validateSnippet = (draft: SnippetDraft, existing: Snippet[], editingId: string | null): string | null => {
  const trigger = normalizeTrigger(draft.trigger);
  if (trigger.length <= TRIGGER_PREFIX.length) return 'Enter a trigger';
  if (hasWhitespace(trigger)) return 'A trigger cannot contain spaces';
  if (!draft.body.trim()) return 'Enter the text to insert';
  if (existing.some((snippet) => snippet.id !== editingId && snippet.trigger === trigger)) {
    return 'Another snippet already uses this trigger';
  }
  return null;
};

export const findExpansion = (text: string, caret: number, snippets: Snippet[]): { start: number; snippet: Snippet } | null => {
  let start = caret;
  while (start > 0 && text[start - 1].trim() !== '') start -= 1;

  const token = foldText(text.slice(start, caret));
  const snippet = snippets.find((candidate) => candidate.trigger === token);
  return snippet ? { start, snippet } : null;
};
