import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { HttpError } from '@/lib/chat-guard';
import { VOICE_LIMITS } from './limits';
import { draftRequestSchema, improveRequestSchema, sanitizeProfile, smartRepliesRequestSchema, styleRequestSchema } from './schemas';
import { normalizeReplies } from './server/normalize';
import { parseBody } from './server/parse';
import { cleanLine, cleanMultiline, stripUnsafe } from './text';

const status = (fn: () => unknown): number => {
  try {
    fn();
  } catch (error) {
    if (error instanceof HttpError) return error.status;
    throw error;
  }
  return 200;
};

describe('normalizeReplies', () => {
  it('trims, drops empties and de-duplicates case insensitively', () => {
    expect(normalizeReplies(['  Sounds good ', 'sounds GOOD', '', '   ', 'Thanks'])).toEqual(['Sounds good', 'Thanks']);
  });

  it('keeps at most the allowed number of replies', () => {
    const replies = Array.from({ length: 10 }, (_, i) => `reply ${i}`);
    expect(normalizeReplies(replies)).toEqual(replies.slice(0, VOICE_LIMITS.smartReplies));
  });

  it('flattens line breaks and caps the length by characters, not UTF-16 units', () => {
    const [reply] = normalizeReplies([`line one\nline two ${'😀'.repeat(200)}`]);
    expect(reply).not.toContain('\n');
    expect(Array.from(reply)).toHaveLength(VOICE_LIMITS.smartReplyChars);
    const characters = Array.from(reply);
    expect(characters[characters.length - 1]).toBe('😀');
  });

  it('strips hidden tag characters used for prompt smuggling', () => {
    const smuggled = `ok${String.fromCodePoint(0xe0041, 0xe0042)}`;
    expect(normalizeReplies([smuggled])).toEqual(['ok']);
  });

  it('returns an empty list for no replies', () => {
    expect(normalizeReplies([])).toEqual([]);
  });
});

describe('parseBody', () => {
  const schema = z.object({ text: z.string().max(5), n: z.number() });

  it('returns parsed data', () => {
    expect(parseBody(schema, { text: 'hi', n: 1 })).toEqual({ text: 'hi', n: 1 });
  });

  it('answers 413 when a size limit was exceeded and 400 for any other problem', () => {
    expect(status(() => parseBody(schema, { text: 'too long text', n: 1 }))).toBe(413);
    expect(status(() => parseBody(schema, { text: 'ok', n: 'x' }))).toBe(400);
    expect(status(() => parseBody(schema, null))).toBe(400);
  });
});

describe('text cleaning', () => {
  it('removes control characters and hidden tags but keeps newlines and tabs', () => {
    expect(stripUnsafe(`a\u0000b\tc\nd\r\ne${String.fromCodePoint(0xe0001)}`)).toBe('ab\tc\nd\ne');
  });

  it('collapses runs of blank lines and trims', () => {
    expect(cleanMultiline('\n\n a\n\n\n\n b \n', 100)).toBe('a\n\n b');
  });

  it('flattens whitespace for single lines', () => {
    expect(cleanLine(' a \n\t b ', 100)).toBe('a b');
  });

  it('never splits a surrogate pair when truncating', () => {
    const cut = cleanLine('a😀😀', 2);
    expect(cut).toBe('a😀');
    expect(cut).not.toMatch(/[\uD800-\uDBFF]$/);
  });
});

describe('request schemas', () => {
  const thread = [{ from: 'Ann', fromMe: false, date: 'today', subject: 's', body: 'hello\u0000 world' }];

  it('cleans, caps and orders thread input', () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ ...thread[0], subject: `s${i}` }));
    const parsed = draftRequestSchema.parse({ threadNewestFirst: many });
    expect(parsed.threadNewestFirst).toHaveLength(VOICE_LIMITS.threadMessages);
    expect(parsed.threadNewestFirst[0].subject).toBe('s0');
    expect(parsed.threadNewestFirst[0].body).toBe('hello world');
    expect(parsed.tone).toBeDefined();
    expect(smartRepliesRequestSchema.parse({ threadNewestFirst: many }).threadNewestFirst).toHaveLength(VOICE_LIMITS.smartReplyMessages);
  });

  it('requires at least one thread message', () => {
    expect(draftRequestSchema.safeParse({ threadNewestFirst: [] }).success).toBe(false);
    expect(draftRequestSchema.safeParse({}).success).toBe(false);
  });

  it('rejects an unknown tone', () => {
    expect(draftRequestSchema.safeParse({ threadNewestFirst: thread, tone: 'sarcastic-pirate' }).success).toBe(false);
  });

  it('needs a language to translate and non empty text to improve', () => {
    expect(improveRequestSchema.safeParse({ text: 'hello', action: 'translate' }).success).toBe(false);
    expect(improveRequestSchema.safeParse({ text: 'hello', action: 'translate', language: 'French' }).success).toBe(true);
    expect(improveRequestSchema.safeParse({ text: ' \u0000 ', action: 'translate', language: 'French' }).success).toBe(false);
    expect(improveRequestSchema.safeParse({ text: 'x'.repeat(VOICE_LIMITS.improveChars + 1), action: 'translate', language: 'French' }).success).toBe(false);
  });

  it('drops empty style samples, caps the count and refuses a request with none', () => {
    const samples = Array.from({ length: 40 }, (_, i) => `sample ${i}`);
    expect(styleRequestSchema.parse({ samples: ['', ...samples] }).samples).toHaveLength(VOICE_LIMITS.maxSamples);
    expect(styleRequestSchema.safeParse({ samples: ['', '  '] }).success).toBe(false);
  });
});

describe('sanitizeProfile', () => {
  it('cleans every free text field and limits the phrase list', () => {
    const profile = sanitizeProfile({
      language: ' English\n',
      formality: 'casual',
      length: 'short',
      greeting: 'Hi,\u0000',
      signOff: 'x'.repeat(500),
      emoji: 'rare',
      phrases: Array.from({ length: 12 }, (_, i) => ` phrase ${i} `).concat(['']),
      notes: 'n'.repeat(1000),
    });
    expect(profile.language).toBe('English');
    expect(profile.greeting).toBe('Hi,');
    expect(profile.signOff).toHaveLength(VOICE_LIMITS.nameChars);
    expect(profile.phrases).toHaveLength(VOICE_LIMITS.profilePhrases);
    expect(profile.phrases[0]).toBe('phrase 0');
    expect(profile.notes).toHaveLength(VOICE_LIMITS.notesChars);
  });
});
