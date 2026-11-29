import { senderWithAddress } from '@/lib/sender';
import { foldIgnoringAccents } from '@/lib/text-fold';
import { subjectPrefixKind } from '@/lib/subject';
import {
  AUTOMATED_CATEGORY_LABELS,
  AUTOMATED_LOCAL_PARTS,
  BORDERLINE_THRESHOLD,
  COLD_SIGNALS,
  COLD_THRESHOLD,
  MAX_SALES_PHRASE_HITS,
  SALES_PHRASES_BY_LANGUAGE,
  type ColdSignalId,
} from './data/cold-signals';
import { COLD_AI_LIMITS } from './limits';
import { senderKey } from './sender-key';
import type { ColdCandidateInput, ColdVerdict, ScannedMessage } from './types';

type ColdVerdictLevel = 'cold' | 'borderline' | 'clear';

type ColdScore = {
  score: number;
  level: ColdVerdictLevel;
  signals: ColdSignalId[];
  known: boolean;
};

export type ColdRow = {
  message: ScannedMessage;
  score: ColdScore;
  level: ColdVerdictLevel;
  aiReason?: string;
};

type ColdRowsInput = {
  messages: ScannedMessage[];
  knownCorrespondents: ReadonlySet<string>;
  coldLabelId: string | null;
  categories: boolean;
  verdicts: ReadonlyMap<string, ColdVerdict>;
};

type ColdContext = {
  senderCounts: ReadonlyMap<string, number>;
  knownCorrespondents: ReadonlySet<string>;
  categories: boolean;
};

const SALES_PHRASES = [...new Set(Object.values(SALES_PHRASES_BY_LANGUAGE).flat().map(foldIgnoringAccents))];
const AUTOMATED_MAILBOXES = new Set(AUTOMATED_LOCAL_PARTS);
const LOCAL_PART_PUNCTUATION = ['.', '-', '_'];

const mailboxName = (key: string): string => {
  const local = key.slice(0, Math.max(key.indexOf('@'), 0));
  return Array.from(local)
    .filter((char) => !LOCAL_PART_PUNCTUATION.includes(char))
    .join('');
};

export const isAutomatedAddress = (address: string): boolean => AUTOMATED_MAILBOXES.has(mailboxName(senderKey(address)));

const salesPhraseHits = (message: ScannedMessage): number => {
  const text = foldIgnoringAccents(`${message.subject} ${message.snippet}`);
  return Math.min(SALES_PHRASES.filter((phrase) => text.includes(phrase)).length, MAX_SALES_PHRASE_HITS);
};

const isFakeReply = (message: ScannedMessage): boolean =>
  !message.hasReplyHeaders && subjectPrefixKind(message.subject) !== null;

const flag = (condition: boolean): number => (condition ? 1 : 0);

const levelFor = (score: number): ColdVerdictLevel => {
  if (score >= COLD_THRESHOLD) return 'cold';
  if (score >= BORDERLINE_THRESHOLD) return 'borderline';
  return 'clear';
};

const countSenders = (messages: ScannedMessage[]): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const message of messages) {
    counts.set(message.senderKey, (counts.get(message.senderKey) ?? 0) + 1);
  }
  return counts;
};

const scoreColdEmail = (message: ScannedMessage, context: ColdContext): ColdScore => {
  if (context.knownCorrespondents.has(message.senderKey)) {
    return { score: 0, level: 'clear', signals: [], known: true };
  }

  const hits: [ColdSignalId, number][] = [
    ['firstTimeSender', flag(context.senderCounts.get(message.senderKey) === 1)],
    ['noUnsubscribeHeader', flag(!message.unsubscribe)],
    ['salesPhrase', salesPhraseHits(message)],
    ['fakeReply', flag(isFakeReply(message))],
    ['automatedSender', flag(AUTOMATED_MAILBOXES.has(mailboxName(message.senderKey)))],
    ['automatedHeaders', flag(message.isAutomated)],
    ['automatedCategory', flag(context.categories && message.labelIds.some((id) => AUTOMATED_CATEGORY_LABELS.includes(id)))],
  ];

  let score = 0;
  const signals: ColdSignalId[] = [];
  for (const [signal, times] of hits) {
    if (times === 0) continue;
    score += COLD_SIGNALS[signal].weight * times;
    signals.push(signal);
  }

  return { score, level: levelFor(score), signals, known: false };
};

export const buildColdRows = ({ messages, knownCorrespondents, coldLabelId, categories, verdicts }: ColdRowsInput): ColdRow[] => {
  const context: ColdContext = { senderCounts: countSenders(messages), knownCorrespondents, categories };
  const rows: ColdRow[] = [];
  for (const message of messages) {
    if (coldLabelId && message.labelIds.includes(coldLabelId)) continue;
    const score = scoreColdEmail(message, context);
    const verdict = verdicts.get(message.id);
    const level: ColdVerdictLevel = verdict ? (verdict.cold ? 'cold' : 'clear') : score.level;
    if (level !== 'clear') rows.push({ message, score, level, aiReason: verdict?.reason });
  }
  return rows.sort((a, b) => b.score.score - a.score.score);
};

export const borderlineForAi = (rows: ColdRow[]): ColdRow[] =>
  rows.filter((row) => row.level === 'borderline').slice(0, COLD_AI_LIMITS.maxPerCheck);

const cap = (value: string, max: number): string => {
  let result = '';
  for (const char of value) {
    if (result.length + char.length > max) break;
    result += char;
  }
  return result;
};

export const toColdCandidate = (message: ScannedMessage): ColdCandidateInput => ({
  id: message.id,
  from: cap(senderWithAddress({ name: message.senderName, email: message.senderEmail }), COLD_AI_LIMITS.fromChars),
  subject: cap(message.subject, COLD_AI_LIMITS.subjectChars),
  snippet: cap(message.snippet, COLD_AI_LIMITS.snippetChars),
});
