import { z } from 'zod';
import { isValidRecipientList, normalizeRecipients, splitRecipients } from './recipients';

export const MAX_BODY_LENGTH = 50000;

const INVALID_ADDRESS = 'Enter valid email addresses, separated by commas';

const optionalRecipients = z.string().refine(isValidRecipientList, INVALID_ADDRESS);

export const emailSchema = z.object({
  to: optionalRecipients.refine((value) => splitRecipients(value).length > 0, 'Recipient is required'),
  subject: z.string().min(1, 'Subject is required'),
  body: z.string().max(MAX_BODY_LENGTH, 'Message is too long'),
  cc: optionalRecipients,
  bcc: optionalRecipients,
});

export type EmailForm = z.infer<typeof emailSchema>;

export const optionalRecipientList = (value: string): string | undefined => normalizeRecipients(value) || undefined;
