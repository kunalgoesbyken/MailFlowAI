import type { Email, EmailAddress } from '@/types/email';
import type { TriageCategory } from '@/features/triage/categories';
import { cleanedBody } from '@/features/voice/clean-body';
import { cleanLine } from '@/features/voice/text';
import type { Rule, RuleCondition, TextField } from './schema';

const BODY_MATCH_CHARS = 20_000;
const FIELD_MATCH_CHARS = 2_000;
const DAY_MS = 24 * 60 * 60 * 1000;

export type MatchContext = {
  now: number;
  categoryOf: (email: Email) => TriageCategory | null;
};

export const fold = (value: string, max: number = FIELD_MATCH_CHARS): string =>
  cleanLine(value.normalize('NFKC'), max).toLowerCase();

const foldedBodies = new WeakMap<Email, string>();

const foldedBody = (email: Email): string => {
  const cached = foldedBodies.get(email);
  if (cached !== undefined) return cached;
  const folded = fold(cleanedBody(email, BODY_MATCH_CHARS), BODY_MATCH_CHARS);
  foldedBodies.set(email, folded);
  return folded;
};

const addressText = ({ name, email }: EmailAddress): string => `${name ?? ''} ${email}`;

const fieldText = (email: Email, field: TextField): string => {
  switch (field) {
    case 'from':
      return fold(addressText(email.from));
    case 'to':
      return fold([...email.to, ...(email.cc ?? [])].map(addressText).join(' '));
    case 'subject':
      return fold(email.subject);
    case 'body':
      return foldedBody(email);
  }
};

const conditionMatches = (condition: RuleCondition, email: Email, context: MatchContext): boolean => {
  switch (condition.field) {
    case 'listUnsubscribe':
      return email.hasListUnsubscribe === true;
    case 'category':
      return context.categoryOf(email) === condition.value;
    case 'olderThanDays': {
      const sentAt = new Date(email.date).getTime();
      return Number.isFinite(sentAt) && context.now - sentAt > condition.days * DAY_MS;
    }
    default:
      return fieldText(email, condition.field).includes(fold(condition.value));
  }
};

export const usesCategory = (rule: Rule): boolean => rule.conditions.some((condition) => condition.field === 'category');

export const ruleMatches = (rule: Rule, email: Email, context: MatchContext): boolean =>
  rule.match === 'all'
    ? rule.conditions.every((condition) => conditionMatches(condition, email, context))
    : rule.conditions.some((condition) => conditionMatches(condition, email, context));
