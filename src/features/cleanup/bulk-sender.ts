import type { Email } from '@/types/email';
import { isAutomatedAddress } from './cold';

export const isBulkSender = (email: Email): boolean => email.isBulk === true || email.hasListUnsubscribe === true || email.isAutoSubmitted === true || isAutomatedAddress(email.from.email);
