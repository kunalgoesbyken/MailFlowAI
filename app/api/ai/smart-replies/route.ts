import { aiRoute } from '@/lib/ai-route';
import { parseBody, runObject } from '@/lib/ai-model';
import { smartRepliesOutputSchema, smartRepliesRequestSchema } from '@/features/voice/schemas';
import { normalizeReplies } from '@/features/voice/server/normalize';
import { buildSmartRepliesPrompt } from '@/features/voice/server/prompts';

const MAX_OUTPUT_TOKENS = 500;

export const POST = aiRoute(async ({ body, model }) => {
  const request = parseBody(smartRepliesRequestSchema, body);
  const { replies } = await runObject({
    model,
    schema: smartRepliesOutputSchema,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    temperature: 0.5,
    ...buildSmartRepliesPrompt(request),
  });
  return Response.json({ replies: normalizeReplies(replies) });
});
