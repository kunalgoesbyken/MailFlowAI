import { VOICE_LIMITS } from '../limits';
import { cleanLine } from '../text';

export const normalizeReplies = (replies: string[]): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const reply of replies) {
    const text = cleanLine(reply, VOICE_LIMITS.smartReplyChars);
    const key = text.toLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    result.push(text);
    if (result.length === VOICE_LIMITS.smartReplies) break;
  }
  return result;
};
