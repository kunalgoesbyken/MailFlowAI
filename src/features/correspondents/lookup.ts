import { normalizeAddress, parseAddressList } from '@/lib/address';
import { runPool } from '@/lib/pool';
import { getMailProvider } from '@/features/flow/mail-service';
import type { MailReader } from '@/services/mail/ports';
import { CORRESPONDENT_LIMITS } from './limits';
import { correspondentKey, listCorrespondents, saveCorrespondents, type CorrespondentRecord } from './store';

const QUOTE = '"';

const STRICT_ADDRESS = /^[^\s@"()<>,;:[\]]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

const isQueryable = (address: string): boolean => STRICT_ADDRESS.test(address);

const sentQuery = (address: string): string => `in:sent to:${QUOTE}${address}${QUOTE}`;

const hasWrittenTo = async (reader: MailReader, address: string): Promise<boolean> =>
  (await reader.messageRefs(sentQuery(address), { limit: 1 })).items.length > 0;

const record = (account: string, address: string, written: boolean, at: number): CorrespondentRecord => ({
  key: correspondentKey(account, address),
  account,
  address,
  written,
  at,
});

export const findFirstTimeSenders = async (account: string, senders: readonly string[], now: number): Promise<Set<string>> => {
  const addresses = [...new Set(senders.map(normalizeAddress))].filter((address) => address !== account && isQueryable(address));
  const cached = await listCorrespondents(account);
  const firstTime = new Set<string>();
  const unresolved: string[] = [];

  for (const address of addresses) {
    const known = cached.get(address);
    if (known?.written) continue;
    if (known && now - known.at < CORRESPONDENT_LIMITS.unwrittenTtlMs) firstTime.add(address);
    else unresolved.push(address);
  }

  const lookups = unresolved.slice(0, CORRESPONDENT_LIMITS.lookupsPerRun);
  if (lookups.length === 0) return firstTime;

  const { reader } = await getMailProvider();
  const fresh: CorrespondentRecord[] = [];
  await runPool(lookups, CORRESPONDENT_LIMITS.lookupConcurrency, async (address) => {
    try {
      const written = await hasWrittenTo(reader, address);
      fresh.push(record(account, address, written, now));
      if (!written) firstTime.add(address);
    } catch {
      return;
    }
  });
  await saveCorrespondents(fresh);
  return firstTime;
};

export const rememberWrittenTo = async (account: string, recipients: readonly string[], now: number): Promise<void> => {
  const addresses = [...new Set(recipients.flatMap((value) => parseAddressList(value)).map(({ email }) => normalizeAddress(email)))];
  await saveCorrespondents(addresses.filter((address) => address.includes('@')).map((address) => record(account, address, true, now)));
};
