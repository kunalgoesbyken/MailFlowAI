import type { Email } from '@/types/email';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';

export const isStarred = (email: Email): boolean => email.labels.includes(SYSTEM_LABEL.starred);
