import { aiRoute } from '@/lib/ai-route';
import { HttpError } from '@/lib/chat-guard';
import { improveOutputSchema, improveRequestSchema } from '@/features/voice/schemas';
import { stripUnsafe } from '@/features/voice/text';
import { parseBody } from '@/features/voice/server/parse';
import { buildImprovePrompt } from '@/features/voice/server/prompts';
import { runObject } from '@/features/voice/server/run-model';

export const POST = aiRoute(async ({ body, model }) => {
  const request = parseBody(improveRequestSchema, body);
  const { text } = await runObject({
    model,
    schema: improveOutputSchema,
    temperature: 0.2,
    ...buildImprovePrompt(request),
  });

  const edited = stripUnsafe(text).trim();
  if (!edited) throw new HttpError(502, 'The AI returned empty text');
  return Response.json({ text: edited });
});
