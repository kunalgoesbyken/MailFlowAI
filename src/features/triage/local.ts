import { resolveRowIds, toNumberedRows } from '@/lib/ai-model';
import { chunk } from '@/lib/chunk';
import { clean, toPromptBlock } from '@/lib/prompt';
import { runLocalVariants } from '@/features/local-ai/run';
import type { AiTask } from '@/features/local-ai/task';
import { TRIAGE_LIMITS, type DigestEmailInput, type TriageEmailInput } from './categories';
import { DIGEST_SYSTEM_PROMPT, TRIAGE_SYSTEM_PROMPT } from './prompts';
import {
  digestModelSchema,
  digestResponseSchema,
  triageModelSchema,
  triageResponseSchema,
  type DigestResponse,
  type TriageResponse,
} from './schemas';
import { parseEmails } from './server';

export const LOCAL_TRIAGE = {
  batch: 8,
  snippetSteps: [TRIAGE_LIMITS.maxSnippetChars, 60, 0],
  digestEmails: 20,
  digestSnippetSteps: [TRIAGE_LIMITS.maxSnippetChars, 60, 0],
} as const;

const triageRows = (emails: TriageEmailInput[], snippetChars: number): string =>
  toPromptBlock(
    'emails',
    toNumberedRows(emails, ({ from, subject, snippet }) => [from, subject, snippet.slice(0, snippetChars)])
  );

const classifyLocal = async ({ emails }: { emails: TriageEmailInput[] }, signal?: AbortSignal): Promise<TriageResponse> => {
  const results: TriageResponse['results'] = [];
  for (const batch of chunk(parseEmails(emails, TRIAGE_LIMITS.maxBatch), LOCAL_TRIAGE.batch)) {
    const output = await runLocalVariants({
      system: TRIAGE_SYSTEM_PROMPT,
      schema: triageModelSchema,
      variants: LOCAL_TRIAGE.snippetSteps.map((chars) => triageRows(batch, chars)),
      signal,
    });
    results.push(...resolveRowIds(output.results, batch));
  }
  return { results };
};

export const triageTask: AiTask<{ emails: TriageEmailInput[] }, TriageResponse> = {
  path: '/api/ai/triage',
  response: triageResponseSchema,
  local: classifyLocal,
};

const digestRows = (emails: DigestEmailInput[], snippetChars: number): string =>
  toPromptBlock(
    'emails',
    toNumberedRows(emails, ({ from, subject, snippet, category, isNew }) => [
      from,
      subject,
      snippet.slice(0, snippetChars),
      category,
      isNew ? 1 : 0,
    ])
  );

const digestLocal = async ({ emails }: { emails: DigestEmailInput[] }, signal?: AbortSignal): Promise<DigestResponse> => {
  const known = parseEmails(emails, TRIAGE_LIMITS.maxDigestEmails).slice(0, LOCAL_TRIAGE.digestEmails);
  const digest = await runLocalVariants({
    system: DIGEST_SYSTEM_PROMPT,
    schema: digestModelSchema,
    variants: LOCAL_TRIAGE.digestSnippetSteps.map((chars) => digestRows(known, chars)),
    signal,
  });
  return {
    overview: clean(digest.overview, TRIAGE_LIMITS.maxOverviewChars),
    needsReply: resolveRowIds(digest.needsReply, known).map(({ id, action }) => ({ id, action: clean(action, TRIAGE_LIMITS.maxNoteChars) })),
    highlights: resolveRowIds(digest.highlights, known).map(({ id, summary }) => ({
      id,
      summary: clean(summary, TRIAGE_LIMITS.maxNoteChars),
    })),
  };
};

export const digestTask: AiTask<{ emails: DigestEmailInput[] }, DigestResponse> = {
  path: '/api/ai/digest',
  response: digestResponseSchema,
  local: digestLocal,
};
