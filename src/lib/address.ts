export type ParsedAddress = { name: string; email: string };

type Mode = 'text' | 'quote' | 'angle' | 'comment';

type Draft = { display: string; angle: string | null; comment: string };

const LIST_SEPARATORS = new Set([',', ';']);
const GROUP_MARKER = ':';
const WHITESPACE_RUNS = /\s+/g;

const emptyDraft = (): Draft => ({ display: '', angle: null, comment: '' });

const LOOSE_QUOTE = "'";

const tidy = (value: string): string => {
  const name = value.replace(WHITESPACE_RUNS, ' ').trim();
  const looselyQuoted = name.length > 1 && name.startsWith(LOOSE_QUOTE) && name.endsWith(LOOSE_QUOTE);
  return looselyQuoted ? name.slice(1, -1).trim() : name;
};

const toAddress = ({ display, angle, comment }: Draft): ParsedAddress | null => {
  const email = (angle ?? display).trim();
  if (!email) return null;
  const name = angle === null ? comment : display || comment;
  return { name: tidy(name), email };
};

export const parseAddressList = (value: string): ParsedAddress[] => {
  const addresses: ParsedAddress[] = [];
  let draft = emptyDraft();
  let mode: Mode = 'text';
  let depth = 0;

  const flush = (): void => {
    const address = toAddress(draft);
    if (address) addresses.push(address);
    draft = emptyDraft();
  };

  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];

    if (mode === 'quote' || mode === 'comment') {
      const escaped = char === '\\';
      const next = escaped ? (value[++index] ?? '') : char;
      if (!escaped && mode === 'quote' && char === '"') {
        mode = 'text';
        continue;
      }
      if (!escaped && mode === 'comment') {
        depth += char === '(' ? 1 : char === ')' ? -1 : 0;
        if (depth === 0) {
          mode = 'text';
          continue;
        }
      }
      if (mode === 'quote') draft.display += next;
      else draft.comment += next;
      continue;
    }

    if (mode === 'angle') {
      if (char === '>') mode = 'text';
      else draft.angle += char;
      continue;
    }

    if (char === '"') mode = 'quote';
    else if (char === '(') {
      mode = 'comment';
      depth = 1;
    } else if (char === '<') {
      mode = 'angle';
      draft.angle = '';
    } else if (LIST_SEPARATORS.has(char)) flush();
    else if (char === GROUP_MARKER && draft.angle === null) draft = emptyDraft();
    else draft.display += char;
  }

  flush();
  return addresses;
};

export const normalizeAddress = (address: string): string => address.trim().toLowerCase();

export const parseAddress = (value: string): ParsedAddress =>
  parseAddressList(value)[0] ?? { name: '', email: '' };
