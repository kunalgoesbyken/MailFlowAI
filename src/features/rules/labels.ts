import { SNOOZE_LABEL } from '@/features/flow/snooze';
import { TRIAGE_CATEGORIES, labelNameFor } from '@/features/triage/categories';
import { foldText } from '@/lib/text-fold';
import { fullLabelName, type Rule } from './schema';

export const INBOX_LABEL = 'INBOX';
export const UNREAD_LABEL = 'UNREAD';
export const STARRED_LABEL = 'STARRED';
export const AI_DRAFT_LABEL = fullLabelName('AI draft');

const RESERVED = new Set([SNOOZE_LABEL, AI_DRAFT_LABEL, ...TRIAGE_CATEGORIES.map(labelNameFor)].map(foldText));

export const reservedLabelProblem = (rule: Rule): string | null => {
  for (const action of rule.actions) {
    if (action.type !== 'label') continue;
    const name = fullLabelName(action.name);
    if (RESERVED.has(foldText(name))) {
      return `${name} is managed by MailFlow itself. Pick a different label name.`;
    }
  }
  return null;
};
