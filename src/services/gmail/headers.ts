import type { GmailMessage } from '@/types/email';

export const headerValue = (message: GmailMessage, name: string): string | undefined => {
  const wanted = name.toLowerCase();
  return message.payload?.headers?.find((header) => header.name.toLowerCase() === wanted)?.value;
};

export const messageTimeMs = (message: GmailMessage): number => {
  const internal = Number(message.internalDate);
  if (Number.isFinite(internal) && internal > 0) return internal;
  const parsed = Date.parse(headerValue(message, 'Date') ?? '');
  return Number.isNaN(parsed) ? 0 : parsed;
};
