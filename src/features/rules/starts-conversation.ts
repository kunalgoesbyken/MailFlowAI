import type { Email } from '@/types/email';
import { isBulkSender } from '@/features/cleanup/bulk-sender';

export const startsConversation = (email: Email): boolean => !isBulkSender(email) && !email.isReply;
