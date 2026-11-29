import { foldText } from '@/lib/text-fold';

const BOUNDARY_CHARS = ' -_/:.;@';
const CONSECUTIVE_BONUS = 2;
const BOUNDARY_BONUS = 5;
const SUBSTRING_BONUS = 20;
const GAP_PENALTY = 0.1;
const LENGTH_PENALTY = 0.01;

const isVisible = (char: string) => char.trim() !== '';

export const fuzzyScore = (query: string, text: string): number | null => {
  const needle = [...foldText(query)].filter(isVisible);
  if (needle.length === 0) return 0;

  const hay = foldText(text);
  let score = 0;
  let from = 0;
  let streak = 0;

  for (const char of needle) {
    const at = hay.indexOf(char, from);
    if (at === -1) return null;

    streak = at === from && from > 0 ? streak + 1 : 0;
    const atBoundary = at === 0 || BOUNDARY_CHARS.includes(hay[at - 1]);
    score += 1 + streak * CONSECUTIVE_BONUS + (atBoundary ? BOUNDARY_BONUS : 0) - (at - from) * GAP_PENALTY;
    from = at + char.length;
  }

  if (hay.includes(needle.join(''))) score += SUBSTRING_BONUS;
  return score - hay.length * LENGTH_PENALTY;
};

export const bestFuzzyScore = (query: string, texts: string[]): number | null => {
  let best: number | null = null;
  for (const text of texts) {
    const score = fuzzyScore(query, text);
    if (score !== null && (best === null || score > best)) best = score;
  }
  return best;
};
