import { aiPost } from '@/lib/ai-client';
import {
  isTriageCategory,
  type DigestEmailInput,
  type DigestResponse,
  type TriageEmailInput,
  type TriageResponse,
  type TriageResult,
} from './categories';

export const classifyEmails = async (emails: TriageEmailInput[]): Promise<TriageResult[]> => {
  const { results } = await aiPost<TriageResponse>('/api/ai/triage', { emails });
  return results.filter(({ category }) => isTriageCategory(category));
};

export const fetchDigest = (emails: DigestEmailInput[]): Promise<DigestResponse> =>
  aiPost<DigestResponse>('/api/ai/digest', { emails });
