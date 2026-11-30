import type { Email } from '@/types/email';
import type { TriageCategory } from '@/features/triage/categories';
import { cleanedBody } from '@/features/voice/clean-body';
import { cleanLine } from '@/features/voice/text';
import { normalizeAddress } from '@/lib/address';
import { addLocalDays } from '@/lib/local-date';
import { foldText } from '@/lib/text-fold';
import { addressMatches, addressPattern } from './address-pattern';
import type { Rule, RuleCondition } from './schema';
import { startsConversation } from './starts-conversation';

const BODY_MATCH_CHARS = 20_000;
const FIELD_MATCH_CHARS = 2_000;

export type MatchContext = {
  now: number;
  categoryOf: (email: Email) => TriageCategory | null;
  firstTimeSenders: ReadonlySet<string>;
};

const fold = (value: string, max: number = FIELD_MATCH_CHARS): string => foldText(cleanLine(value, max));

const foldedBodies = new WeakMap<Email, string>();

const foldedBody = (email: Email): string => {
  const cached = foldedBodies.get(email);
  if (cached !== undefined) return cached;
  const folded = fold(cleanedBody(email, BODY_MATCH_CHARS), BODY_MATCH_CHARS);
  foldedBodies.set(email, folded);
  return folded;
};

const recipients = (email: Email) => [...email.to, ...(email.cc ?? [])];

const isOlderThan = (email: Email, days: number, now: number): boolean => {
  const sentAt = new Date(email.date).getTime();
  return Number.isFinite(sentAt) && sentAt < addLocalDays(now, -days).getTime();
};

const isFirstTimeSender = (email: Email, context: MatchContext): boolean =>
  startsConversation(email) && context.firstTimeSenders.has(normalizeAddress(email.from.email));

const conditionMatches = (condition: RuleCondition, email: Email, context: MatchContext): boolean => {
  switch (condition.field) {
    case 'listUnsubscribe':
      return email.hasListUnsubscribe === true;
    case 'firstTimeSender':
      return isFirstTimeSender(email, context);
    case 'category':
      return context.categoryOf(email) === condition.value;
    case 'olderThanDays':
      return isOlderThan(email, condition.days, context.now);
    case 'from':
      return addressMatches(addressPattern(condition.value), email.from);
    case 'to': {
      const pattern = addressPattern(condition.value);
      return recipients(email).some((recipient) => addressMatches(pattern, recipient));
    }
    case 'subject':
      return fold(email.subject).includes(fold(condition.value));
    case 'body':
      return foldedBody(email).includes(fold(condition.value));
  }
};

export const usesFirstTimeSender = (rule: Rule): boolean => rule.conditions.some((condition) => condition.field === 'firstTimeSender');

export const usesCategory = (rule: Rule): boolean => rule.conditions.some((condition) => condition.field === 'category');

export const ruleMatches = (rule: Rule, email: Email, context: MatchContext): boolean =>
  rule.match === 'all'
    ? rule.conditions.every((condition) => conditionMatches(condition, email, context))
    : rule.conditions.some((condition) => conditionMatches(condition, email, context));
