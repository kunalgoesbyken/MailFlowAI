import { z } from 'zod';
import { VOICE_LIMITS } from './limits';
import { cleanLine, cleanMultiline, stripUnsafe } from './text';
import { DEFAULT_TONE, IMPROVE_ACTIONS, TONE_IDS } from './tones';

export const styleProfileShape = z.object({
  language: z.string().describe('Main language the person writes in, in English, for example "English" or "Hindi".'),
  formality: z.enum(['casual', 'neutral', 'formal']),
  length: z
    .enum(['very_short', 'short', 'medium', 'long'])
    .describe('Typical email length. very_short is one or two sentences, long is several paragraphs.'),
  greeting: z.string().describe('Usual way they open an email, for example "Hi," or "Hey,". Empty if they skip it.'),
  signOff: z.string().describe('Usual closing phrase without the name, for example "Thanks," or "Cheers,". Empty if none.'),
  emoji: z.enum(['never', 'rare', 'often']),
  phrases: z
    .array(z.string())
    .describe('A few short generic wording habits, for example "sounds good" or "let me know". No names, numbers or facts.'),
  notes: z
    .string()
    .describe('One or two sentences on other habits such as capitalisation, punctuation, contractions or directness.'),
});

export type StyleProfile = z.infer<typeof styleProfileShape>;

export const sanitizeProfile = (profile: StyleProfile): StyleProfile => ({
  language: cleanLine(profile.language, VOICE_LIMITS.languageChars),
  formality: profile.formality,
  length: profile.length,
  greeting: cleanLine(profile.greeting, VOICE_LIMITS.nameChars),
  signOff: cleanLine(profile.signOff, VOICE_LIMITS.nameChars),
  emoji: profile.emoji,
  phrases: profile.phrases
    .map((phrase) => cleanLine(phrase, VOICE_LIMITS.nameChars))
    .filter(Boolean)
    .slice(0, VOICE_LIMITS.profilePhrases),
  notes: cleanLine(profile.notes, VOICE_LIMITS.notesChars),
});

const line = (max: number) => z.string().transform((value) => cleanLine(value, max));
const block = (max: number) => z.string().transform((value) => cleanMultiline(value, max));

const threadMessageSchema = z.object({
  from: line(VOICE_LIMITS.fieldChars),
  fromMe: z.boolean(),
  date: line(VOICE_LIMITS.languageChars),
  subject: line(VOICE_LIMITS.fieldChars),
  body: block(VOICE_LIMITS.messageChars),
});

export type ThreadMessage = z.input<typeof threadMessageSchema>;

const newestFirst = (max: number) =>
  z
    .array(threadMessageSchema)
    .min(1)
    .transform((messages) => messages.slice(0, max));

const styleInput = styleProfileShape.transform(sanitizeProfile).nullish();

export const styleRequestSchema = z.object({
  samples: z
    .array(block(VOICE_LIMITS.sampleChars))
    .transform((samples) => samples.filter(Boolean).slice(0, VOICE_LIMITS.maxSamples))
    .refine((samples) => samples.length > 0, 'No usable samples'),
});

export const draftRequestSchema = z.object({
  threadNewestFirst: newestFirst(VOICE_LIMITS.threadMessages),
  intent: block(VOICE_LIMITS.intentChars).optional(),
  tone: z.enum(TONE_IDS).default(DEFAULT_TONE),
  style: styleInput,
  senderName: line(VOICE_LIMITS.nameChars).optional(),
});

export const smartRepliesRequestSchema = z.object({
  threadNewestFirst: newestFirst(VOICE_LIMITS.smartReplyMessages),
  style: styleInput,
});

export const improveRequestSchema = z
  .object({
    text: z
      .string()
      .max(VOICE_LIMITS.improveChars)
      .transform(stripUnsafe)
      .refine((text) => text.trim().length > 0, 'Empty text'),
    action: z.enum(IMPROVE_ACTIONS),
    language: line(VOICE_LIMITS.languageChars).optional(),
  })
  .refine((request) => request.action !== 'translate' || !!request.language, 'Missing language');

export const styleResponseSchema = z.object({ profile: styleProfileShape });

export const draftOutputSchema = z.object({
  draft: z.string().describe('The reply body only. No subject line, no quoted history, no commentary.'),
});

export const smartRepliesOutputSchema = z.object({
  replies: z
    .array(z.string())
    .describe('Up to 3 distinct one-line replies. Empty when no reply is expected.'),
});

export const improveOutputSchema = z.object({
  text: z.string().describe('The edited text only. No commentary.'),
});
