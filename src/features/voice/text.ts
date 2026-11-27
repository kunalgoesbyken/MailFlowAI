const HIDDEN_TAG_CHARS = /[\u{E0000}-\u{E007F}]/gu;
const CONTROL_CHARS = /\p{Cc}/gu;
const EXTRA_BLANK_LINES = /\n{3,}/g;
const WHITESPACE_RUNS = /\s+/g;

const truncate = (value: string, max: number): string => Array.from(value).slice(0, max).join('');

export const stripUnsafe = (value: string): string =>
  value
    .split('\r\n')
    .join('\n')
    .replace(HIDDEN_TAG_CHARS, '')
    .replace(CONTROL_CHARS, (char) => (char === '\n' || char === '\t' ? char : ''));

export const cleanMultiline = (value: string, max: number): string =>
  truncate(stripUnsafe(value).replace(EXTRA_BLANK_LINES, '\n\n').trim(), max);

export const cleanLine = (value: string, max: number): string =>
  truncate(stripUnsafe(value).replace(WHITESPACE_RUNS, ' ').trim(), max);
