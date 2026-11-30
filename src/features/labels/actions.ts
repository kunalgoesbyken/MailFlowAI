import { useAppStore } from '@/store';
import { allLoadedEmails } from '@/store/loaded-emails';
import type { Email } from '@/types/email';
import { changeLabels, type Revert } from '@/features/bulk/ops';
import { getCapabilities, getMailProvider } from '@/features/flow/mail-service';
import { LABEL_PREFIX } from '@/features/triage/categories';
import { endLabelSearch, renameLabelSearch } from '@/features/search/run';
import { sameLabelName } from '@/services/mail/label-name';
import { appliedLabelsOf, childLabelsOf, useLabelsStore, type MailLabel } from './store';

type RenameResult = { name: string; failedChildren: number };

const cleanName = (raw: string, labels: MailLabel[], ownId?: string): string => {
  const name = raw.trim();
  if (!name) throw new Error('Enter a label name');
  if (name.startsWith(LABEL_PREFIX)) throw new Error(`Names starting with ${LABEL_PREFIX} are reserved for MailFlowAI`);
  if (labels.some((label) => label.id !== ownId && sameLabelName(label.name, name))) {
    throw new Error(`A label named "${name}" already exists`);
  }
  return name;
};

export const createLabel = async (raw: string): Promise<MailLabel> => {
  const name = cleanName(raw, useLabelsStore.getState().labels);
  const { labels } = await getMailProvider();
  const created = await labels.create(name);
  await useLabelsStore.getState().load();
  return { id: created.id, name: created.name, type: 'user' };
};

const moveToFolder = (emails: Email[], folderId: string): Promise<Revert> => {
  const { labels } = useLabelsStore.getState();
  const previous = emails.flatMap((email) => appliedLabelsOf(labels, email.labels)).map((label) => label.id);
  return changeLabels(emails, { add: [folderId], remove: [...new Set(previous)].filter((id) => id !== folderId) });
};

export const addLabel = (emails: Email[], labelId: string): Promise<Revert> =>
  getCapabilities().multiLabel ? changeLabels(emails, { add: [labelId], remove: [] }) : moveToFolder(emails, labelId);

export const renameLabel = async (label: MailLabel, raw: string): Promise<RenameResult> => {
  const { labels } = useLabelsStore.getState();
  const name = cleanName(raw, labels, label.id);
  if (name === label.name) return { name, failedChildren: 0 };

  const store = (await getMailProvider()).labels;
  const children = childLabelsOf(labels, label);
  await store.rename(label.id, name);

  let failedChildren = 0;
  for (const child of children) {
    try {
      await store.rename(child.id, `${name}${child.name.slice(label.name.length)}`);
    } catch {
      failedChildren++;
    }
  }

  renameLabelSearch(label.id, name);

  await useLabelsStore.getState().load();
  return { name, failedChildren };
};

export const deleteLabel = async (label: MailLabel): Promise<void> => {
  const { labels } = await getMailProvider();
  await labels.remove(label.id);

  const app = useAppStore.getState();
  const copies = allLoadedEmails(app);
  const touched = new Set<string>();
  for (const email of copies) {
    if (touched.has(email.id) || !email.labels.includes(label.id)) continue;
    touched.add(email.id);
    app.updateEmail(email.id, { labels: email.labels.filter((id) => id !== label.id) });
  }

  endLabelSearch(label.id);

  await useLabelsStore.getState().load();
};
