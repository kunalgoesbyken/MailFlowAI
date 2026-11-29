import { aiRoute } from '@/lib/ai-route';
import { parseBody, runObject } from '@/lib/ai-model';
import { HttpError } from '@/lib/errors';
import { VOICE_LIMITS } from '@/features/voice/limits';
import { draftOutputSchema, draftRequestSchema } from '@/features/voice/schemas';
import { cleanMultiline } from '@/features/voice/text';
import { buildDraftPrompt } from '@/features/voice/server/prompts';

const MAX_OUTPUT_TOKENS = 1000;

export const POST = aiRoute(async ({ body, model }) => {
  const request = parseBody(draftRequestSchema, body);
  const { draft } = await runObject({
    model,
    schema: draftOutputSchema,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    temperature: 0.4,
    ...buildDraftPrompt(request),
  });

  const text = cleanMultiline(draft, VOICE_LIMITS.draftChars);
  if (!text) throw new HttpError(502, 'The AI returned an empty draft');
  return Response.json({ draft: text });
});
