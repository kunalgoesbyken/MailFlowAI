import { requireAccount } from '@/features/flow/account';
import { UserFacingError } from '@/lib/errors';
import { notifyLocalChange } from './changes';
import { SYNC_SCHEMA_VERSION, parseDocument, serializeDocument } from './document';
import { restoreSections, takeSnapshot } from './snapshot';

const MAX_IMPORT_BYTES = 10_000_000;
const FILE_TYPE = 'application/json';
const DATE_CHARS = 10;

const downloadText = (filename: string, text: string): void => {
  const url = URL.createObjectURL(new Blob([text], { type: FILE_TYPE }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  link.click();
  URL.revokeObjectURL(url);
};

export const exportSettings = async (): Promise<void> => {
  const account = requireAccount();
  const { sections } = await takeSnapshot(account);
  const exportedAt = new Date();
  const text = serializeDocument({ version: SYNC_SCHEMA_VERSION, account, updatedAt: exportedAt.getTime(), sections });
  downloadText(`mailflow-settings-${exportedAt.toISOString().slice(0, DATE_CHARS)}.json`, text);
};

export const importSettings = async (file: File): Promise<void> => {
  const account = requireAccount();
  if (file.size > MAX_IMPORT_BYTES) throw new UserFacingError('This file is too large to be a MailFlowAI settings file');
  const parsed = parseDocument(await file.text());
  if (parsed.kind === 'newer') throw new UserFacingError('This file was made by a newer version of MailFlowAI. Update and try again.');
  if (parsed.kind === 'invalid') throw new UserFacingError('This is not a MailFlowAI settings file');
  if (parsed.document.account !== account) {
    throw new UserFacingError(`This file belongs to ${parsed.document.account}. Sign in to that account to import it.`);
  }
  await restoreSections(account, parsed.document.sections, 'merge');
  notifyLocalChange();
};
