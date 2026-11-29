import ky, { type KyInstance, type Options } from 'ky';
import { isDemoMode } from '@/features/demo/is-demo';
import { GMAIL_API_BASE } from './types';

const demoFetch = async (input: Request, init?: RequestInit): Promise<Response> => {
  const { demoFetch: answer } = await import('@/features/demo/client-mailbox');
  return answer(input, init);
};

export const gmailClient = (token: string, options: Options = {}): KyInstance =>
  ky.create({
    prefix: GMAIL_API_BASE,
    ...options,
    headers: { Authorization: `Bearer ${token}` },
    fetch: isDemoMode() ? demoFetch : undefined,
  });
