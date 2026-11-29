import type { Email } from '@/types/email';

const STARRED = 'STARRED';

export const isStarred = (email: Email): boolean => email.labels.includes(STARRED);
