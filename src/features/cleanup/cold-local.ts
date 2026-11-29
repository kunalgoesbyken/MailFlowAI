import { resolveRowIds, toNumberedRows } from '@/lib/ai-model';
import { chunk } from '@/lib/chunk';
import { clean, toPromptBlock } from '@/lib/prompt';
import { runLocalVariants } from '@/features/local-ai/run';
import type { AiTask } from '@/features/local-ai/task';
import { COLD_SYSTEM_PROMPT, coldModelSchema } from './cold-prompt';
import { COLD_AI_LIMITS } from './limits';
import { coldResponseSchema } from './schemas';
import type { ColdVerdict } from './types';

type ColdItem = { id: string; from: string; subject: string; snippet: string };

type ColdRequest = { items: ColdItem[] };

const LOCAL_COLD = { batch: 8, snippetSteps: [COLD_AI_LIMITS.snippetChars, 60, 0] } as const;

const coldRows = (items: ColdItem[], snippetChars: number): string =>
  toPromptBlock(
    'emails',
    toNumberedRows(items, ({ from, subject, snippet }) => [from, subject, snippet.slice(0, snippetChars)])
  );

const classifyLocal = async ({ items }: ColdRequest, signal?: AbortSignal): Promise<{ verdicts: ColdVerdict[] }> => {
  const verdicts: ColdVerdict[] = [];
  for (const batch of chunk(items, LOCAL_COLD.batch)) {
    const output = await runLocalVariants({
      system: COLD_SYSTEM_PROMPT,
      schema: coldModelSchema,
      variants: LOCAL_COLD.snippetSteps.map((chars) => coldRows(batch, chars)),
      signal,
    });
    verdicts.push(
      ...resolveRowIds(output.verdicts, batch).map(({ id, cold, reason }) => ({ id, cold, reason: clean(reason, COLD_AI_LIMITS.reasonChars) }))
    );
  }
  return { verdicts };
};

export const coldTask: AiTask<ColdRequest, { verdicts: ColdVerdict[] }> = {
  path: '/api/ai/cold',
  response: coldResponseSchema,
  local: classifyLocal,
};
