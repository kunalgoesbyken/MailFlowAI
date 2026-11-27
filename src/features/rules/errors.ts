const FALLBACK_MESSAGE = 'Something went wrong. Try again.';
const MAX_MESSAGE_CHARS = 200;

export const errorMessage = (error: unknown): string =>
  (error instanceof Error && error.message ? error.message : FALLBACK_MESSAGE).slice(0, MAX_MESSAGE_CHARS);
