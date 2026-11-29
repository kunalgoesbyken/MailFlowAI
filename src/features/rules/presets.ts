import { COLD_LABEL_NAME } from '@/features/cleanup/actions';
import { LABEL_PREFIX } from '@/features/triage/categories';
import { ruleSchema, type Rule } from './schema';

export type RulePreset = { label: string; text: string; rule: Rule };

const COLD_LABEL_SHORT_NAME = COLD_LABEL_NAME.slice(LABEL_PREFIX.length);

export const FIRST_TIME_SENDER_PRESET: RulePreset = {
  label: 'First-time senders skip the inbox',
  text: `First-time senders skip the inbox and get ${COLD_LABEL_NAME}`,
  rule: ruleSchema.parse({
    name: 'First-time senders skip the inbox',
    match: 'all',
    conditions: [{ field: 'firstTimeSender' }],
    actions: [{ type: 'label', name: COLD_LABEL_SHORT_NAME }, { type: 'archive' }],
  }),
};
