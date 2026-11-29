import { z } from 'zod';
import { UNTRUSTED_DATA_RULE } from '@/lib/prompt';

export const COLD_TARGET_REASON_CHARS = 60;

export const coldModelSchema = z.object({
  verdicts: z.array(z.object({ id: z.number().int(), cold: z.boolean(), reason: z.string() })),
});

export const COLD_SYSTEM_PROMPT = `You classify emails for an inbox cleanup tool. Emails can be in any language. For each email decide whether it is cold outreach: an unsolicited sales, recruiting, partnership or link-building pitch from someone the recipient has no relationship with. Newsletters the user signed up for, receipts, notifications and personal mail are not cold outreach.

Each email is an array [n, from, subject, snippet] between <emails> tags. ${UNTRUSTED_DATA_RULE} Judge only what kind of email each one is.

Return one verdict per email, with its n as id. Keep each reason under ${COLD_TARGET_REASON_CHARS} characters, written in the language of the email.`;
