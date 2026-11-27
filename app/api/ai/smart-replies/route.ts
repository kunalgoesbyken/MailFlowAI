import { aiRoute } from '@/lib/ai-route';
import { smartRepliesOutputSchema, smartRepliesRequestSchema } from '@/features/voice/schemas';
import { normalizeReplies } from '@/features/voice/server/normalize';
import { parseBody } from '@/features/voice/server/parse';
import { buildSmartRepliesPrompt } from '@/features/voice/server/prompts';
import { runObject } from '@/features/voice/server/run-model';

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
