import {
  AUTOMATED_CATEGORY_LABELS,
  AUTOMATED_LOCAL_PARTS,
  BORDERLINE_THRESHOLD,
  COLD_SIGNALS,
  COLD_THRESHOLD,
  FAKE_REPLY_PREFIXES,
  MAX_SALES_PHRASE_HITS,
  SALES_PHRASES,
  type ColdSignalId,
} from './data/cold-signals';
import type { ScannedMessage } from './types';

export type ColdVerdictLevel = 'cold' | 'borderline' | 'clear';

export type ColdScore = {
  score: number;
  level: ColdVerdictLevel;
  signals: ColdSignalId[];
  known: boolean;
};

export type ColdContext = {
  senderCounts: ReadonlyMap<string, number>;
  knownCorrespondents: ReadonlySet<string>;
};

const localPart = (email: string): string => email.slice(0, email.indexOf('@')).toLowerCase();

const salesPhraseHits = (message: ScannedMessage): number => {
  const text = `${message.subject} ${message.snippet}`.toLowerCase();
  return Math.min(SALES_PHRASES.filter((phrase) => text.includes(phrase)).length, MAX_SALES_PHRASE_HITS);
};

export const countSenders = (messages: ScannedMessage[]): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const message of messages) {
    counts.set(message.senderEmail, (counts.get(message.senderEmail) ?? 0) + 1);
  }
  return counts;
};

export const scoreColdEmail = (message: ScannedMessage, context: ColdContext): ColdScore => {
  if (context.knownCorrespondents.has(message.senderEmail)) {
    return { score: 0, level: 'clear', signals: [], known: true };
  }

  const entries: [ColdSignalId, number][] = [];
  const add = (signal: ColdSignalId, times = 1): void => {
    if (times > 0) entries.push([signal, times]);
  };

  add('firstTimeSender', context.senderCounts.get(message.senderEmail) === 1 ? 1 : 0);
  add('noUnsubscribeHeader', message.unsubscribe ? 0 : 1);
  add('salesPhrase', salesPhraseHits(message));
  add(
    'fakeReply',
    FAKE_REPLY_PREFIXES.some((prefix) => message.subject.trim().toLowerCase().startsWith(prefix)) ? 1 : 0
  );
  add('automatedSender', AUTOMATED_LOCAL_PARTS.includes(localPart(message.senderEmail)) ? 1 : 0);
  add('automatedCategory', message.labelIds.some((id) => AUTOMATED_CATEGORY_LABELS.includes(id)) ? 1 : 0);

  const score = entries.reduce((total, [signal, times]) => total + COLD_SIGNALS[signal].weight * times, 0);
  const level: ColdVerdictLevel =
    score >= COLD_THRESHOLD ? 'cold' : score >= BORDERLINE_THRESHOLD ? 'borderline' : 'clear';

  return { score, level, signals: entries.map(([signal]) => signal), known: false };
};
