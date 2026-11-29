import { aiRoute } from '@/lib/ai-route';
import { parseBody, runObject } from '@/lib/ai-model';
import { sanitizeProfile, styleProfileShape, styleRequestSchema } from '@/features/voice/schemas';
import { buildStylePrompt } from '@/features/voice/server/prompts';

const MAX_OUTPUT_TOKENS = 700;

export const POST = aiRoute(async ({ body, model }) => {
  const request = parseBody(styleRequestSchema, body);
  const profile = await runObject({
    model,
    schema: styleProfileShape,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    temperature: 0.2,
    ...buildStylePrompt(request),
  });
  return Response.json({ profile: sanitizeProfile(profile) });
});
