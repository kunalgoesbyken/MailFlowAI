import { messageOf } from '@/lib/error-message';

const FALLBACK_MESSAGE = 'Something went wrong. Try again.';
const MAX_MESSAGE_CHARS = 200;

export const errorMessage = (error: unknown): string =>
  messageOf(error, FALLBACK_MESSAGE).slice(0, MAX_MESSAGE_CHARS);
