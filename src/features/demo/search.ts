import { DAY_MS } from '@/lib/time';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import { CATEGORY_LABEL } from './label-ids';

export type SearchableMessage = {
  labelIds: ReadonlySet<string>;
  from: string;
  to: string;
  subject: string;
  text: string;
  messageId: string;
  time: number;
};

export type LabelResolver = (name: string) => string | null;

export type CompiledQuery = {
  test: (message: SearchableMessage) => boolean;
  includesHidden: boolean;
};

type Token = { text: string; phrase: boolean; negated: boolean };
type Term = (message: SearchableMessage) => boolean;

export const HIDDEN_LABELS: ReadonlySet<string> = new Set([SYSTEM_LABEL.trash, SYSTEM_LABEL.spam]);

const AGE_UNITS = new Map([
  ['d', DAY_MS],
  ['m', 30 * DAY_MS],
  ['y', 365 * DAY_MS],
]);
const ANYWHERE = 'anywhere';
const OR = 'OR';
const AND = 'AND';
const GROUPING = new Set(['(', ')', '{', '}']);

const SYSTEM_ALIASES = new Map<string, string>([
  ['inbox', SYSTEM_LABEL.inbox],
  ['sent', SYSTEM_LABEL.sent],
  ['trash', SYSTEM_LABEL.trash],
  ['spam', SYSTEM_LABEL.spam],
  ['starred', SYSTEM_LABEL.starred],
  ['important', SYSTEM_LABEL.important],
  ['unread', SYSTEM_LABEL.unread],
  ['draft', SYSTEM_LABEL.draft],
  ['drafts', SYSTEM_LABEL.draft],
]);

const CATEGORY_ALIASES = new Map<string, string>([
  ['primary', CATEGORY_LABEL.personal],
  ['personal', CATEGORY_LABEL.personal],
  ['social', CATEGORY_LABEL.social],
  ['promotions', CATEGORY_LABEL.promotions],
  ['updates', CATEGORY_LABEL.updates],
  ['forums', CATEGORY_LABEL.forums],
]);

const tokenize = (query: string): Token[] => {
  const tokens: Token[] = [];
  let current = '';
  let phrase = false;
  let negated = false;
  let quoted = false;

  const flush = (): void => {
    const text = Array.from(current).filter((char) => !GROUPING.has(char)).join('');
    if (text) tokens.push({ text, phrase, negated });
    current = '';
    phrase = false;
    negated = false;
  };

  for (const char of query) {
    if (char === '"') {
      if (!quoted && current === '') phrase = true;
      quoted = !quoted;
      continue;
    }
    if (!quoted && char === '-' && current === '' && !phrase && !negated) {
      negated = true;
      continue;
    }
    if (!quoted && char.trim() === '') {
      flush();
      continue;
    }
    current += char;
  }
  flush();
  return tokens;
};

const includes = (haystack: string, needle: string): boolean => haystack.toLowerCase().includes(needle.toLowerCase());

const parseAge = (value: string): number | null => {
  const unit = AGE_UNITS.get(value.slice(-1).toLowerCase());
  const amount = Number(value.slice(0, -1));
  return unit && Number.isInteger(amount) && amount >= 0 ? amount * unit : null;
};

const parseDate = (value: string): number | null => {
  const seconds = Number(value);
  if (Number.isInteger(seconds) && seconds > 0) return seconds * 1000;
  const time = new Date(value.split('-').join('/')).getTime();
  return Number.isNaN(time) ? null : time;
};

const stripAngles = (value: string): string => (value.startsWith('<') && value.endsWith('>') ? value.slice(1, -1) : value);

const textTerm = (value: string): Term => (message) =>
  [message.from, message.to, message.subject, message.text].some((field) => includes(field, value));

const labelTerm = (labelId: string | null): Term => (message) => labelId !== null && message.labelIds.has(labelId);

const buildTerm = (token: Token, resolveLabel: LabelResolver, now: number): { term: Term; label: string | null } => {
  const separator = token.text.indexOf(':');
  if (token.phrase || separator <= 0) return { term: textTerm(token.text), label: null };

  const operator = token.text.slice(0, separator).toLowerCase();
  const value = token.text.slice(separator + 1);
  const lower = value.toLowerCase();

  switch (operator) {
    case 'from':
      return { term: (message) => includes(message.from, value), label: null };
    case 'to':
      return { term: (message) => includes(message.to, value), label: null };
    case 'subject':
      return { term: (message) => includes(message.subject, value), label: null };
    case 'is':
      if (lower === 'read') return { term: (message) => !message.labelIds.has(SYSTEM_LABEL.unread), label: null };
      return { term: labelTerm(SYSTEM_ALIASES.get(lower) ?? null), label: null };
    case 'in':
    case 'label': {
      if (lower === ANYWHERE) return { term: () => true, label: ANYWHERE };
      const label = SYSTEM_ALIASES.get(lower) ?? resolveLabel(value);
      return { term: labelTerm(label), label };
    }
    case 'category':
      return { term: labelTerm(CATEGORY_ALIASES.get(lower) ?? null), label: null };
    case 'newer_than':
    case 'older_than': {
      const age = parseAge(lower);
      if (age === null) return { term: () => false, label: null };
      const cutoff = now - age;
      return {
        term: operator === 'newer_than' ? (message) => message.time >= cutoff : (message) => message.time < cutoff,
        label: null,
      };
    }
    case 'after':
    case 'before': {
      const time = parseDate(value);
      if (time === null) return { term: () => false, label: null };
      return {
        term: operator === 'after' ? (message) => message.time >= time : (message) => message.time < time,
        label: null,
      };
    }
    case 'has':
      return { term: () => false, label: null };
    case 'rfc822msgid':
      return { term: (message) => stripAngles(message.messageId) === stripAngles(value), label: null };
    default:
      return { term: textTerm(token.text), label: null };
  }
};

export const compileQuery = (query: string, resolveLabel: LabelResolver, now: number): CompiledQuery => {
  const clauses: Term[][] = [];
  let joinNext = false;
  let includesHidden = false;

  for (const token of tokenize(query)) {
    const keyword = !token.phrase && !token.negated;
    if (keyword && token.text === AND) continue;
    if (keyword && token.text === OR) {
      joinNext = clauses.length > 0;
      continue;
    }

    const { term, label } = buildTerm(token, resolveLabel, now);
    if (!token.negated && label !== null && (label === ANYWHERE || HIDDEN_LABELS.has(label))) includesHidden = true;

    const finalTerm: Term = token.negated ? (message) => !term(message) : term;
    if (joinNext) clauses[clauses.length - 1].push(finalTerm);
    else clauses.push([finalTerm]);
    joinNext = false;
  }

  return {
    test: (message) => clauses.every((clause) => clause.some((term) => term(message))),
    includesHidden,
  };
};
