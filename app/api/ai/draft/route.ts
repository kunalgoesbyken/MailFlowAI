import { aiRoute } from '@/lib/ai-route';
import { HttpError } from '@/lib/chat-guard';
import { VOICE_LIMITS } from '@/features/voice/limits';
import { draftOutputSchema, draftRequestSchema } from '@/features/voice/schemas';
import { cleanMultiline } from '@/features/voice/text';
import { parseBody } from '@/features/voice/server/parse';
import { buildDraftPrompt } from '@/features/voice/server/prompts';
import { runObject } from '@/features/voice/server/run-model';

export const POST = aiRoute(async ({ body, model }) => {
  const request = parseBody(draftRequestSchema, body);
  const { draft } = await runObject({
    model,
    schema: draftOutputSchema,
    temperature: 0.4,
    ...buildDraftPrompt(request),
  });

  const text = cleanMultiline(draft, VOICE_LIMITS.draftChars);
  if (!text) throw new HttpError(502, 'The AI returned an empty draft');
  return Response.json({ draft: text });
});
