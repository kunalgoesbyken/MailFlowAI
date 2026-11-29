import type { Email } from '@/types/email';
import { registerAccountCleanup } from '@/lib/account-data';
import { openIdb } from '@/lib/idb';
import { demoScopedKey } from '@/features/demo/is-demo';

const STORE = 'inbox';
const db = openIdb(demoScopedKey('mailflow-offline'), 1, [{ name: STORE, keyPath: 'account' }]);

const INBOX_CACHE_LIMIT = 100;
const MAX_BODY_CHARS = 200_000;

type CachedInbox = {
  account: string;
  savedAt: number;
  emails: Email[];
};

const toCacheable = (email: Email): Email => ({
  ...email,
  body: email.body.slice(0, MAX_BODY_CHARS),
  htmlBody: email.htmlBody && email.htmlBody.length <= MAX_BODY_CHARS ? email.htmlBody : undefined,
});

const newestFirst = (a: Email, b: Email): number => new Date(b.date).getTime() - new Date(a.date).getTime();

export const readCachedInbox = async (account: string): Promise<Email[]> => {
  const record = await db.read<CachedInbox | undefined>(STORE, (store) => store.get(account));
  return record?.emails ?? [];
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
