import { z } from 'zod';
import type { Email } from '@/types/email';
import { registerAccountCleanup } from '@/lib/account-data';
import { openIdb } from '@/lib/idb';
import { demoScopedKey } from '@/features/demo/is-demo';

const STORE = 'inbox';
const db = openIdb(demoScopedKey('mailflow-offline'), 1, [{ name: STORE, keyPath: 'account' }]);

const INBOX_CACHE_LIMIT = 100;
const MAX_BODY_CHARS = 200_000;

const addressSchema = z.object({ name: z.string().optional(), email: z.string() });

const attachmentSchema = z.object({
  messageId: z.string(),
  partId: z.string(),
  attachmentId: z.string().optional(),
  inlineData: z.string().optional(),
  filename: z.string(),
  mimeType: z.string(),
  size: z.number(),
  contentId: z.string().optional(),
});

const emailSchema: z.ZodType<Email, z.ZodTypeDef, unknown> = z.object({
  id: z.string(),
  threadId: z.string(),
  messageId: z.string().optional(),
  references: z.string().optional(),
  snippet: z.string(),
  subject: z.string(),
  from: addressSchema,
  to: z.array(addressSchema),
  date: z.coerce.date(),
  body: z.string(),
  bodyIsHtml: z.boolean().optional(),
  htmlBody: z.string().optional(),
  attachments: z.array(attachmentSchema).optional(),
  isUnread: z.boolean(),
  labels: z.array(z.string()),
  hasListUnsubscribe: z.boolean().optional(),
  isBulk: z.boolean().optional(),
  isReply: z.boolean().optional(),
  isAutoSubmitted: z.boolean().optional(),
  hasCalendarPart: z.boolean().optional(),
  cc: z.array(addressSchema).optional(),
  bcc: z.array(addressSchema).optional(),
});

const cachedInboxSchema = z.object({
  account: z.string(),
  savedAt: z.number(),
  emails: z.array(emailSchema),
});

type CachedInbox = z.infer<typeof cachedInboxSchema>;

const toCacheable = (email: Email): Email => ({
  ...email,
  body: email.body.slice(0, MAX_BODY_CHARS),
  htmlBody: email.htmlBody && email.htmlBody.length <= MAX_BODY_CHARS ? email.htmlBody : undefined,
});

const newestFirst = (a: Email, b: Email): number => new Date(b.date).getTime() - new Date(a.date).getTime();

export const readCachedInbox = async (account: string): Promise<Email[]> => {
  const record = cachedInboxSchema.safeParse(await db.read<unknown>(STORE, (store) => store.get(account)));
  return record.success ? record.data.emails : [];
};

export const writeCachedInbox = async (account: string, emails: Email[]): Promise<void> => {
  const record: CachedInbox = {
    account,
    savedAt: Date.now(),
    emails: [...emails].sort(newestFirst).slice(0, INBOX_CACHE_LIMIT).map(toCacheable),
  };
  await db.write(STORE, (store) => store.put(record));
};

registerAccountCleanup((account) => db.write(STORE, (store) => store.delete(account)));
