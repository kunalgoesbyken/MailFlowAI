import { aiRoute } from '@/lib/ai-route';
import { parseBody, runObject } from '@/lib/ai-model';
import { smartRepliesOutputSchema, smartRepliesRequestSchema } from '@/features/voice/schemas';
import { normalizeReplies } from '@/features/voice/server/normalize';
import { buildSmartRepliesPrompt } from '@/features/voice/server/prompts';

export const POST = aiRoute(async ({ body, model }) => {
  const request = parseBody(smartRepliesRequestSchema, body);
  const { replies } = await runObject({
    model,
    schema: smartRepliesOutputSchema,
    temperature: 0.5,
    ...buildSmartRepliesPrompt(request),
  });
  return Response.json({ replies: normalizeReplies(replies) });
});
