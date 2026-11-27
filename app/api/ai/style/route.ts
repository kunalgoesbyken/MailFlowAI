import { aiRoute } from '@/lib/ai-route';
import { sanitizeProfile, styleProfileShape, styleRequestSchema } from '@/features/voice/schemas';
import { parseBody } from '@/features/voice/server/parse';
import { buildStylePrompt } from '@/features/voice/server/prompts';
import { runObject } from '@/features/voice/server/run-model';

export const POST = aiRoute(async ({ body, model }) => {
  const request = parseBody(styleRequestSchema, body);
  const profile = await runObject({
    model,
    schema: styleProfileShape,
    temperature: 0.2,
    ...buildStylePrompt(request),
  });
  return Response.json({ profile: sanitizeProfile(profile) });
});
