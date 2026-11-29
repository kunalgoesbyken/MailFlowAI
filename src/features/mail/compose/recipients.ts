import { z } from 'zod';
import { extractEmailAddress } from '@/lib/utils';

const SEPARATORS = /[,;]/;
const JOINER = ', ';
const address = z.string().email();

export const splitRecipients = (value: string): string[] =>
  value
    .split(SEPARATORS)
    .map((recipient) => recipient.trim())
    .filter(Boolean);

export const isValidRecipient = (recipient: string): boolean => address.safeParse(extractEmailAddress(recipient).trim()).success;

export const isValidRecipientList = (value: string): boolean => splitRecipients(value).every(isValidRecipient);

export const normalizeRecipients = (value: string): string => splitRecipients(value).join(JOINER);
