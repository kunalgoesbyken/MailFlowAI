import { z } from 'zod';
import { hasRecipient, isValidRecipientList, normalizeRecipients } from './recipients';

export const MAX_BODY_LENGTH = 50000;

const INVALID_ADDRESS = 'Enter valid email addresses, separated by commas';

const recipients = z.string().refine(isValidRecipientList, INVALID_ADDRESS);

export const emailSchema = z
  .object({
    to: recipients.refine(hasRecipient, 'Recipient is required'),
    subject: z.string().trim().min(1, 'Subject is required'),
    body: z.string(),
    quoted: z.string(),
    cc: recipients,
    bcc: recipients,
  })
  .refine(({ body, quoted }) => body.length + quoted.length <= MAX_BODY_LENGTH, {
    message: 'Message is too long',
    path: ['body'],
  });

export type EmailForm = z.infer<typeof emailSchema>;

export const optionalRecipientList = (value: string): string | undefined => normalizeRecipients(value) || undefined;
