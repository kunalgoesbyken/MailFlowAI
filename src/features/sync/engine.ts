import { toast } from 'sonner';
import { create } from 'zustand';
import { getAccount } from '@/features/flow/account';
import { getMailProvider } from '@/features/flow/mail-service';
import { ensureStoredSettings, hasStoredSettings } from '@/features/rules/db';
import { messageOf } from '@/lib/error-message';
import { UserFacingError } from '@/lib/errors';
import { MINUTE_MS, SECOND_MS } from '@/lib/time';
import type { SyncStore } from '@/services/mail/ports';
import { onLocalChange } from './changes';
import { SYNC_SCHEMA_VERSION, parseDocument, serializeDocument, type SyncDocument } from './document';
import { readMeta, writeMeta, type SyncMeta } from './meta';
import type { RestoreMode } from './sections';
import { isEmptySnapshot, restoreSections, takeSnapshot, type Snapshot } from './snapshot';

const WRITE_INTERVAL_MS = MINUTE_MS;
const SETTLE_MS = 5 * SECOND_MS;
const NEWER_VERSION_MESSAGE = 'Your settings were saved by a newer version of MailFlowAI. Update to keep syncing.';

type SyncPhase = 'idle' | 'syncing' | 'error';

type SyncStatus = { phase: SyncPhase; syncedAt: number | null; error: string | null };

export const useSyncStatus = create<SyncStatus>(() => ({ phase: 'idle', syncedAt: null, error: null }));

type RemoteCopy = { id: string; document: SyncDocument };

type RemoteState = { newest: RemoteCopy | null; otherIds: string[] };

let queue: Promise<unknown> = Promise.resolve();
let timer: ReturnType<typeof setTimeout> | null = null;
let lastWriteAt = 0;

const serial = <T>(task: () => Promise<T>): Promise<T> => {
  const next = queue.then(task, task);
  queue = next.catch(() => undefined);
  return next;
};

const loadRemote = async (store: SyncStore, account: string): Promise<RemoteState> => {
  const copies = await store.list();
  const valid: RemoteCopy[] = [];
  for (const { id, text } of copies) {
    const parsed = parseDocument(text);
    if (parsed.kind === 'newer') throw new UserFacingError(NEWER_VERSION_MESSAGE);
    if (parsed.kind === 'ok' && parsed.document.account === account) valid.push({ id, document: parsed.document });
  }
  valid.sort((a, b) => b.document.updatedAt - a.document.updatedAt);
  const [newest = null] = valid;
  return { newest, otherIds: valid.slice(1).map((copy) => copy.id) };
};

const assertActive = (account: string): void => {
  if (getAccount() !== account) throw new Error('The account changed while syncing');
};

const record = async (account: string, meta: Omit<SyncMeta, 'sentinel'>): Promise<void> => {
  await ensureStoredSettings(account);
  writeMeta(account, { ...meta, sentinel: true });
};

const push = async (account: string, store: SyncStore, snapshot: Snapshot, staleIds: string[]): Promise<void> => {
  assertActive(account);
  const updatedAt = Date.now();
  const document: SyncDocument = { version: SYNC_SCHEMA_VERSION, account, updatedAt, sections: snapshot.sections };
  const remoteId = await store.insert(serializeDocument(document));
  await record(account, { hash: snapshot.hash, updatedAt, remoteId, syncedAt: updatedAt });
  lastWriteAt = updatedAt;
  await store.trash(staleIds).catch((error: unknown) => console.warn('Could not remove an old settings copy', error));
};

const adopt = async (account: string, copy: RemoteCopy, mode: RestoreMode, store: SyncStore, staleIds: string[]): Promise<void> => {
  assertActive(account);
  await restoreSections(account, copy.document.sections, mode);
  const after = await takeSnapshot(account);
  if (mode === 'merge') {
    await push(account, store, after, [copy.id, ...staleIds]);
    return;
  }
  await record(account, { hash: after.hash, updatedAt: copy.document.updatedAt, remoteId: copy.id, syncedAt: Date.now() });
};

const reconcile = async (account: string, onlyIfChanged: boolean): Promise<void> => {
  const meta = readMeta(account);
  const local = await takeSnapshot(account);
  const changed = meta ? local.hash !== meta.hash : !isEmptySnapshot(local);
  if (onlyIfChanged && !changed) return;

  const { sync: store } = await getMailProvider();
  const { newest, otherIds } = await loadRemote(store, account);

  if (newest === null) {
    if (changed || meta !== null) await push(account, store, local, otherIds);
    return;
  }
  if (meta !== null && newest.id === meta.remoteId) {
    if (!changed) return;
    const storageLost = meta.sentinel && !(await hasStoredSettings(account));
    if (storageLost) await adopt(account, newest, 'merge', store, otherIds);
    else await push(account, store, local, otherIds);
    return;
  }
  if (changed) {
    await adopt(account, newest, 'merge', store, otherIds);
    return;
  }
  if (newest.document.updatedAt > (meta?.updatedAt ?? 0)) await adopt(account, newest, 'replace', store, otherIds);
  else await push(account, store, local, [newest.id, ...otherIds]);
};

const run = (account: string, onlyIfChanged: boolean): Promise<boolean> => {
  useSyncStatus.setState({ phase: 'syncing', error: null });
  return serial(async () => {
    try {
      await reconcile(account, onlyIfChanged);
      useSyncStatus.setState({ phase: 'idle', syncedAt: Date.now() });
      return true;
    } catch (error) {
      console.warn('Settings sync failed', error);
      useSyncStatus.setState({ phase: 'error', error: messageOf(error, 'Could not reach Gmail') });
      return false;
    }
  });
};

const schedule = (): void => {
  if (timer !== null) return;
  const delay = Math.max(SETTLE_MS, lastWriteAt + WRITE_INTERVAL_MS - Date.now());
  timer = setTimeout(() => {
    timer = null;
    const account = getAccount();
    if (!account) return;
    void run(account, true).then((ok) => {
      if (!ok) {
        lastWriteAt = Date.now();
        schedule();
      }
    });
  }, delay);
};

const cancelSchedule = (): void => {
  if (timer !== null) clearTimeout(timer);
  timer = null;
};

export const startSync = (account: string): (() => void) => {
  const stopListening = onLocalChange(schedule);
  void run(account, false);
  return () => {
    stopListening();
    cancelSchedule();
  };
};

export const syncNow = (): Promise<boolean> => {
  const account = getAccount();
  return account ? run(account, false) : Promise.resolve(false);
};

export const flushBeforeSignOut = async (): Promise<void> => {
  const account = getAccount();
  if (!account) return;
  cancelSchedule();
  if (!(await run(account, true))) toast.warning('Your latest changes could not be saved to Gmail before signing out');
};
