import { z } from 'zod';
import { UserFacingError } from '@/lib/errors';
import { toPromptBlock } from '@/lib/prompt';
import { runLocal } from '@/features/local-ai/run';
import type { AiTask } from '@/features/local-ai/task';
import { cleanMultiline } from '@/features/voice/text';
import { RULE_SYSTEM_PROMPT } from './prompt';
import { RULE_LIMITS, ruleFromOutput, ruleOutputSchema } from './schema';

const UNUSABLE_RULE = 'That could not be turned into a rule. Try naming the sender, subject or words to look for.';

type RuleRequest = { text: string };

type RuleResult = { rule?: unknown };

const localRule = async ({ text }: RuleRequest, signal?: AbortSignal): Promise<RuleResult> => {
  const output = await runLocal({
    system: RULE_SYSTEM_PROMPT,
    schema: ruleOutputSchema,
    prompt: toPromptBlock('rule', { text: cleanMultiline(text, RULE_LIMITS.textChars) }),
    signal,
  });
  const problem = cleanMultiline(output.problem, RULE_LIMITS.valueChars);
  if (problem) throw new UserFacingError(problem);
  const parsed = ruleFromOutput(output);
  if (!parsed.success) throw new UserFacingError(UNUSABLE_RULE);
  return { rule: parsed.data };
};

export const ruleTask: AiTask<RuleRequest, RuleResult> = {
  path: '/api/ai/rule',
  response: z.object({ rule: z.unknown() }),
  local: localRule,
  serverBody: ({ text }) => ({ text }),
};
