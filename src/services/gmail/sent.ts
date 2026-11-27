import type { Email } from '@/types/email';
import type { GmailService } from './index';

export const fetchRecentSent = async (gmail: GmailService, count: number): Promise<Email[]> => {
  const { messages } = await gmail.listMessages(['SENT'], count);
  if (!messages?.length) return [];

  const full = await gmail.getBatchMessages(messages.map((message) => message.id));
  return full.map((message) => gmail.parseMessage(message));
};
