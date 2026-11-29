import { useRef, useState, type RefObject } from 'react';
import { aiPost } from '@/lib/ai-client';
import { formatCount } from '@/lib/format';
import { UserFacingError } from '@/lib/errors';
import { VOICE_LIMITS } from './limits';
import { improveOutputSchema } from './schemas';
import { splitQuote } from '@/features/mail/compose/reply-compose';
import type { ImproveAction } from './tones';
import { useAiTask } from './useAiTask';

type UseImproveOptions = {
  bodyRef: RefObject<HTMLTextAreaElement | null>;
  body: string;
  setBody: (body: string) => void;
};

type ImproveInput = { action: ImproveAction; language?: string };

type Undo = { before: string; after: string };

type Target = { start: number; end: number };

const selectionOf = (el: HTMLTextAreaElement | null, body: string): Target => {
  if (el && el.selectionEnd > el.selectionStart && el.value === body) {
    return { start: el.selectionStart, end: el.selectionEnd };
  }
  return { start: 0, end: splitQuote(body).own.length };
};

const keepEdgeSpace = (original: string, edited: string): string => {
  const leading = original.slice(0, original.length - original.trimStart().length);
  const trailing = original.slice(original.trimEnd().length);
  return `${leading}${edited}${trailing}`;
};

export const useImprove = ({ bodyRef, body, setBody }: UseImproveOptions) => {
  const [undo, setUndo] = useState<Undo | null>(null);
  const bodyNow = useRef(body);
  bodyNow.current = body;

  const task = useAiTask(async (signal: AbortSignal, { action, language }: ImproveInput) => {
    const before = bodyNow.current;
    const { start, end } = selectionOf(bodyRef.current, before);
    const target = before.slice(start, end);

    if (!target.trim()) throw new UserFacingError('Write something first, or select the text to improve.');
    if (target.length > VOICE_LIMITS.improveChars) {
      throw new UserFacingError(`Select a smaller part. The limit is ${formatCount(VOICE_LIMITS.improveChars)} characters.`);
    }

    const { text } = await aiPost('/api/ai/improve', { text: target, action, language }, signal, improveOutputSchema);
    if (bodyNow.current !== before) throw new UserFacingError('The message changed while the AI was working. Try again.');

    const replacement = keepEdgeSpace(target, text);
    const after = `${before.slice(0, start)}${replacement}${before.slice(end)}`;
    setBody(after);
    setUndo({ before, after });
    bodyRef.current?.setSelectionRange(start, start + replacement.length);
  });

  const canUndo = !!undo && undo.after === body;

  const revert = (): void => {
    if (!undo || !canUndo) return;
    setBody(undo.before);
    setUndo(null);
  };

  return { improve: task.run, cancel: task.cancel, isImproving: task.isLoading, error: task.error, canUndo, revert };
};
