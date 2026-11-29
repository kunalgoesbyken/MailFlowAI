import type { z } from 'zod';
import { UserFacingError } from '@/lib/errors';
import { truncateText } from '@/lib/prompt';
import { runLocalVariants } from '@/features/local-ai/run';
import type { AiTask } from '@/features/local-ai/task';
import { VOICE_LIMITS } from './limits';
import {
  draftOutputSchema,
  draftRequestSchema,
  improveOutputSchema,
  improveRequestSchema,
  sanitizeProfile,
  smartRepliesOutputSchema,
  smartRepliesRequestSchema,
  styleProfileShape,
  styleRequestSchema,
  styleResponseSchema,
  type ThreadMessage,
} from './schemas';
import { normalizeReplies } from './server/normalize';
import { buildDraftPrompt, buildImprovePrompt, buildSmartRepliesPrompt, buildStylePrompt } from './server/prompts';
import { cleanMultiline, stripUnsafe } from './text';

const UNREADABLE_REQUEST = 'That request could not be read.';
const EMPTY_DRAFT = 'The AI returned an empty draft. Try again.';
const EMPTY_TEXT = 'The AI returned empty text. Try again.';

type ThreadStep = { messages: number; chars: number };

const DRAFT_STEPS: ThreadStep[] = [
  { messages: VOICE_LIMITS.threadMessages, chars: VOICE_LIMITS.messageChars },
  { messages: 3, chars: 800 },
  { messages: 1, chars: 500 },
];

const SMART_REPLY_STEPS: ThreadStep[] = [
  { messages: VOICE_LIMITS.smartReplyMessages, chars: VOICE_LIMITS.smartReplyMessageChars },
  { messages: 1, chars: 500 },
  { messages: 1, chars: 250 },
];

const STYLE_SAMPLE_STEPS = [VOICE_LIMITS.maxSamples, 6, 3];

const readRequest = <Schema extends z.ZodTypeAny>(schema: Schema, request: unknown): z.output<Schema> => {
  const parsed = schema.safeParse(request);
  if (!parsed.success) throw new UserFacingError(UNREADABLE_REQUEST);
  return parsed.data;
};

const shrinkThread = (messages: ThreadMessage[], { messages: count, chars }: ThreadStep): ThreadMessage[] =>
  messages.slice(0, count).map((message) => ({ ...message, body: truncateText(message.body, chars) }));

type DraftRequest = z.input<typeof draftRequestSchema>;

const localDraft = async (request: DraftRequest, signal?: AbortSignal): Promise<{ draft: string }> => {
  const parsed = readRequest(draftRequestSchema, request);
  const { draft } = await runLocalVariants({
    system: buildDraftPrompt(parsed).system,
    schema: draftOutputSchema,
    variants: DRAFT_STEPS.map((step) => buildDraftPrompt({ ...parsed, threadNewestFirst: shrinkThread(parsed.threadNewestFirst, step) }).prompt),
    signal,
  });
  const text = cleanMultiline(draft, VOICE_LIMITS.draftChars);
  if (!text) throw new UserFacingError(EMPTY_DRAFT);
  return { draft: text };
};

export const draftTask: AiTask<DraftRequest, { draft: string }> = {
  path: '/api/ai/draft',
  response: draftOutputSchema,
  local: localDraft,
};

type SmartRepliesRequest = z.input<typeof smartRepliesRequestSchema>;

const localSmartReplies = async (request: SmartRepliesRequest, signal?: AbortSignal): Promise<{ replies: string[] }> => {
  const parsed = readRequest(smartRepliesRequestSchema, request);
  const { replies } = await runLocalVariants({
    system: buildSmartRepliesPrompt(parsed).system,
    schema: smartRepliesOutputSchema,
    variants: SMART_REPLY_STEPS.map((step) => buildSmartRepliesPrompt({ ...parsed, threadNewestFirst: shrinkThread(parsed.threadNewestFirst, step) }).prompt),
    signal,
  });
  return { replies: normalizeReplies(replies) };
};

export const smartRepliesTask: AiTask<SmartRepliesRequest, { replies: string[] }> = {
  path: '/api/ai/smart-replies',
  response: smartRepliesOutputSchema,
  local: localSmartReplies,
};

type ImproveRequest = z.input<typeof improveRequestSchema>;

const localImprove = async (request: ImproveRequest, signal?: AbortSignal): Promise<{ text: string }> => {
  const parsed = readRequest(improveRequestSchema, request);
  const { system, prompt } = buildImprovePrompt(parsed);
  const { text } = await runLocalVariants({ system, schema: improveOutputSchema, variants: [prompt], signal });
  const edited = stripUnsafe(text).trim();
  if (!edited) throw new UserFacingError(EMPTY_TEXT);
  return { text: edited };
};

export const improveTask: AiTask<ImproveRequest, { text: string }> = {
  path: '/api/ai/improve',
  response: improveOutputSchema,
  local: localImprove,
};

type StyleRequest = z.input<typeof styleRequestSchema>;

const localStyle = async (request: StyleRequest, signal?: AbortSignal): Promise<z.infer<typeof styleResponseSchema>> => {
  const parsed = readRequest(styleRequestSchema, request);
  const { system } = buildStylePrompt(parsed);
  const profile = await runLocalVariants({
    system,
    schema: styleProfileShape,
    variants: STYLE_SAMPLE_STEPS.map((count) => buildStylePrompt({ samples: parsed.samples.slice(0, count) }).prompt),
    signal,
  });
  return { profile: sanitizeProfile(profile) };
};

export const styleTask: AiTask<StyleRequest, z.infer<typeof styleResponseSchema>> = {
  path: '/api/ai/style',
  response: styleResponseSchema,
  local: localStyle,
};
