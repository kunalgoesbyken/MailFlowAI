import { aiRoute } from '@/lib/ai-route';
import { parseBody, runObject } from '@/lib/ai-model';
import { HttpError } from '@/lib/errors';
import { improveOutputSchema, improveRequestSchema } from '@/features/voice/schemas';
import { stripUnsafe } from '@/features/voice/text';
import { buildImprovePrompt } from '@/features/voice/server/prompts';

const OUTPUT_HEADROOM_TOKENS = 400;
const MAX_OUTPUT_TOKENS = 4000;
const TYPED_FIELDS = ['text', 'action', 'language'];

export const POST = aiRoute(
  async ({ body, model }) => {
    const request = parseBody(improveRequestSchema, body);
    const { text } = await runObject({
      model,
      schema: improveOutputSchema,
      maxOutputTokens: Math.min(MAX_OUTPUT_TOKENS, request.text.length + OUTPUT_HEADROOM_TOKENS),
      temperature: 0.2,
      ...buildImprovePrompt(request),
    });

    const edited = stripUnsafe(text).trim();
    if (!edited) throw new HttpError(502, 'The AI returned empty text');
    return Response.json({ text: edited });
  },
  { typedFields: TYPED_FIELDS }
);
