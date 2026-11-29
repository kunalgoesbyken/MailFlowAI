import { z } from 'zod';
import { parseAddressList } from '@/services/gmail/address';

const SEPARATORS = /[,;]/;
const JOINER = ', ';
const address = z.string().email();

export const splitRecipients = (value: string): string[] =>
  value
    .split(SEPARATORS)
    .map((recipient) => recipient.trim())
    .filter(Boolean);

export const isValidRecipient = (recipient: string): boolean => {
  const parsed = parseAddressList(recipient);
  return parsed.length === 1 && address.safeParse(parsed[0].email).success;
};

export const isValidRecipientList = (value: string): boolean => splitRecipients(value).every(isValidRecipient);

export const normalizeRecipients = (value: string): string => splitRecipients(value).join(JOINER);
