import { HttpError } from '@/lib/http-error';
import { isRecord } from '@/lib/json-body';
import { clean } from '@/lib/prompt';
import {
  TRIAGE_LIMITS,
  isTriageCategory,
  type DigestEmailInput,
} from './categories';

export const TRIAGE_MODEL_OPTIONS = {
  temperature: 0,
  maxOutputTokens: 4096,
  providerOptions: { groq: { reasoningEffort: 'low' } },
} as const;

export const parseEmails = (raw: unknown, max: number): DigestEmailInput[] => {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new HttpError(400, 'Missing or empty emails array');
  }
  if (raw.length > max) {
    throw new HttpError(413, `Too many emails (max ${max})`);
  }

  const seen = new Set<string>();
  const emails: DigestEmailInput[] = [];

  for (const entry of raw) {
    if (!isRecord(entry)) throw new HttpError(400, 'Invalid email');
    const id = clean(entry.id, TRIAGE_LIMITS.maxIdChars);
    if (!id) throw new HttpError(400, 'Invalid email id');
    if (seen.has(id)) continue;
    seen.add(id);

    emails.push({
      id,
      from: clean(entry.from, TRIAGE_LIMITS.maxFromChars),
      subject: clean(entry.subject, TRIAGE_LIMITS.maxSubjectChars),
      snippet: clean(entry.snippet, TRIAGE_LIMITS.maxSnippetChars),
      category: isTriageCategory(entry.category) ? entry.category : null,
      isNew: entry.isNew === true,
    });
  }

  return emails;
};
