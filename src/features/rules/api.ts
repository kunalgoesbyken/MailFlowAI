import { z } from 'zod';
import { aiPost } from '@/lib/ai-client';
import { describeAiError } from '@/lib/ai-error-message';
import { AiError } from '@/lib/errors';
import { ruleSchema, type Rule } from './schema';

const UNPROCESSABLE_STATUS = 422;

const ruleResponseSchema = z.object({ rule: z.unknown() });

const requestRule = async (text: string): Promise<unknown> => {
  try {
    return (await aiPost('/api/ai/rule', { text }, undefined, ruleResponseSchema)).rule;
  } catch (error) {
    if (error instanceof AiError && error.status === UNPROCESSABLE_STATUS) throw new Error(error.message);
    throw new Error(describeAiError(error));
  }
};

export const parseRuleText = async (text: string): Promise<Rule> => {
  const parsed = ruleSchema.safeParse(await requestRule(text));
  if (!parsed.success) throw new Error('The AI returned a rule MailFlow cannot use. Try rephrasing it.');
  return parsed.data;
};
