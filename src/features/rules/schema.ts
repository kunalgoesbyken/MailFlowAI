import { z } from 'zod';
import { LABEL_PREFIX, TRIAGE_CATEGORIES, TRIAGE_META, type TriageCategory } from '@/features/triage/categories';
import { cleanLine, cleanMultiline } from '@/features/voice/text';
import { plural } from '@/lib/plural';
import { foldText } from '@/lib/text-fold';
import { addressPattern, type AddressPattern } from './address-pattern';

export const RULE_LIMITS = {
  textChars: 500,
  nameChars: 80,
  valueChars: 200,
  labelChars: 60,
  instructionChars: 300,
  maxConditions: 8,
  maxActions: 6,
  maxOlderThanDays: 90,
  maxRules: 50,
} as const;

const MATCH_MODES = ['all', 'any'] as const;
const ADDRESS_FIELDS = ['from', 'to'] as const;
const CONTENT_FIELDS = ['subject', 'body'] as const;
const CONDITION_FIELDS = [...ADDRESS_FIELDS, ...CONTENT_FIELDS, 'listUnsubscribe', 'firstTimeSender', 'category', 'olderThanDays'] as const;
const FLAG_ACTIONS = ['archive', 'markRead', 'star'] as const;
const ACTION_TYPES = ['label', ...FLAG_ACTIONS, 'snooze', 'draftReply'] as const;
export const SNOOZE_UNTIL = ['tomorrow', 'weekend', 'next-week'] as const;

export type SnoozeUntil = (typeof SNOOZE_UNTIL)[number];

const LABEL_SEPARATOR = '/';

const normalizeLabelName = (raw: string): string => {
  let name = cleanLine(raw, RULE_LIMITS.valueChars);
  while (foldText(name).startsWith(foldText(LABEL_PREFIX))) name = name.slice(LABEL_PREFIX.length);
  return name
    .split(LABEL_SEPARATOR)
    .map((segment) => segment.trim())
    .filter(Boolean)
    .join(LABEL_SEPARATOR)
    .slice(0, RULE_LIMITS.labelChars);
};

export const fullLabelName = (name: string): string => `${LABEL_PREFIX}${name}`;

const line = (max: number) =>
  z
    .string()
    .transform((value) => cleanLine(value, max))
    .pipe(z.string().min(1));

const addressValue = line(RULE_LIMITS.valueChars).refine((value) => addressPattern(value).value !== '', {
  message: 'An address condition needs a sender, an address or a domain',
});

const conditionSchema = z.discriminatedUnion('field', [
  z.object({ field: z.enum(ADDRESS_FIELDS), value: addressValue }),
  z.object({ field: z.enum(CONTENT_FIELDS), value: line(RULE_LIMITS.valueChars) }),
  z.object({ field: z.literal('listUnsubscribe') }),
  z.object({ field: z.literal('firstTimeSender') }),
  z.object({ field: z.literal('category'), value: z.enum(TRIAGE_CATEGORIES) }),
  z.object({ field: z.literal('olderThanDays'), days: z.number().int().min(1).max(RULE_LIMITS.maxOlderThanDays) }),
]);

const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('label'), name: z.string().transform(normalizeLabelName).pipe(z.string().min(1)) }),
  z.object({ type: z.enum(FLAG_ACTIONS) }),
  z.object({ type: z.literal('snooze'), until: z.enum(SNOOZE_UNTIL) }),
  z.object({
    type: z.literal('draftReply'),
    instruction: z.string().transform((value) => cleanMultiline(value, RULE_LIMITS.instructionChars)),
  }),
]);

export type RuleCondition = z.infer<typeof conditionSchema>;
type RuleAction = z.infer<typeof actionSchema>;

export const ruleSchema = z
  .object({
    name: line(RULE_LIMITS.nameChars),
    match: z.enum(MATCH_MODES),
    conditions: z.array(conditionSchema).min(1).max(RULE_LIMITS.maxConditions),
    actions: z.array(actionSchema).min(1).max(RULE_LIMITS.maxActions),
  })
  .superRefine((rule, context) => {
    const seen = new Set<string>();
    for (const action of rule.actions) {
      const key = action.type === 'label' ? `label:${foldText(action.name)}` : action.type;
      if (seen.has(key)) {
        context.addIssue({ code: z.ZodIssueCode.custom, message: 'An action appears twice' });
      }
      seen.add(key);
    }
    if (seen.has('snooze') && seen.has('archive')) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: 'Snooze already takes the email out of the inbox, so drop archive' });
    }
  });

export type Rule = z.infer<typeof ruleSchema>;

export const ruleOutputSchema = z.object({
  problem: z
    .string()
    .describe('Empty when the request can be turned into a rule. Otherwise one short sentence telling the user what to change.'),
  name: z.string().describe('A short name for the rule, under 60 characters.'),
  match: z.enum(MATCH_MODES).describe('all: every condition must hold. any: at least one condition must hold.'),
  conditions: z.array(z.object({ field: z.enum(CONDITION_FIELDS), value: z.string() })),
  actions: z.array(z.object({ type: z.enum(ACTION_TYPES), value: z.string() })),
});

type RuleOutput = z.infer<typeof ruleOutputSchema>;

const toCondition = ({ field, value }: RuleOutput['conditions'][number]): unknown => {
  if (field === 'listUnsubscribe' || field === 'firstTimeSender') return { field };
  if (field === 'olderThanDays') return { field, days: Number(value.trim()) };
  return { field, value };
};

const toAction = ({ type, value }: RuleOutput['actions'][number]): unknown => {
  if (type === 'label') return { type, name: value };
  if (type === 'snooze') return { type, until: value.trim() };
  if (type === 'draftReply') return { type, instruction: value };
  return { type };
};

export const ruleFromOutput = (output: RuleOutput): ReturnType<typeof ruleSchema.safeParse> =>
  ruleSchema.safeParse({
    name: output.name,
    match: output.match,
    conditions: output.conditions.map(toCondition),
    actions: output.actions.map(toAction),
  });

const quote = (value: string): string => `"${value}"`;

const SNOOZE_LABELS: Record<SnoozeUntil, string> = {
  tomorrow: 'tomorrow morning',
  weekend: 'the weekend',
  'next-week': 'next week',
};

const ADDRESS_FIELD_LABELS: Record<'from' | 'to', Record<AddressPattern['kind'], string>> = {
  from: {
    address: 'Sender address is',
    domain: 'Sender address is at the domain',
    name: 'Sender display name contains',
  },
  to: {
    address: 'A recipient address is',
    domain: 'A recipient address is at the domain',
    name: 'A recipient display name contains',
  },
};

const CONTENT_FIELD_LABELS: Record<'subject' | 'body', string> = {
  subject: 'Subject contains',
  body: 'Body contains',
};

const categoryName = (category: TriageCategory): string => TRIAGE_META[category].labelName;

export const describeCondition = (condition: RuleCondition): string => {
  switch (condition.field) {
    case 'listUnsubscribe':
      return 'Is a mailing list (has an unsubscribe header)';
    case 'firstTimeSender':
      return 'First-time sender (you have never written to them, new conversation, not a mailing list)';
    case 'category':
      return `AI sorted it as ${categoryName(condition.value)}`;
    case 'olderThanDays':
      return `Older than ${plural(condition.days, 'day')}`;
    case 'from':
    case 'to': {
      const pattern = addressPattern(condition.value);
      const shown = pattern.kind === 'name' ? condition.value : pattern.value;
      return `${ADDRESS_FIELD_LABELS[condition.field][pattern.kind]} ${quote(shown)}`;
    }
    default:
      return `${CONTENT_FIELD_LABELS[condition.field]} ${quote(condition.value)}`;
  }
};

export const describeAction = (action: RuleAction): string => {
  switch (action.type) {
    case 'label':
      return `Add label ${fullLabelName(action.name)}`;
    case 'archive':
      return 'Archive';
    case 'markRead':
      return 'Mark as read';
    case 'star':
      return 'Star';
    case 'snooze':
      return `Snooze until ${SNOOZE_LABELS[action.until]}`;
    case 'draftReply':
      return action.instruction ? `Draft a reply (${action.instruction})` : 'Draft a reply';
  }
};
