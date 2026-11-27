import { useAppStore } from '@/store';
import { getMailService } from '@/features/flow/mail-service';
import { LABEL_PREFIX } from '@/features/triage/categories';
import { useSearchStore } from '@/features/search/store';
import { childLabelsOf, sameName, useLabelsStore, type MailLabel } from './store';

export type RenameResult = { name: string; failedChildren: number };

const cleanName = (raw: string, labels: MailLabel[], ownId?: string): string => {
  const name = raw.trim();
  if (!name) throw new Error('Enter a label name');
  if (name.startsWith(LABEL_PREFIX)) throw new Error(`Names starting with ${LABEL_PREFIX} are reserved for MailFlowAI`);
  if (labels.some((label) => label.id !== ownId && sameName(label.name, name))) {
    throw new Error(`A label named "${name}" already exists`);
  }
  return name;
};

export const createLabel = async (raw: string): Promise<MailLabel> => {
  const name = cleanName(raw, useLabelsStore.getState().labels);
  const gmail = await getMailService();
  const created = await gmail.createLabel(name);
  await useLabelsStore.getState().load();
  return { id: created.id, name: created.name, type: 'user' };
};

export const renameLabel = async (label: MailLabel, raw: string): Promise<RenameResult> => {
  const { labels } = useLabelsStore.getState();
  const name = cleanName(raw, labels, label.id);
  if (name === label.name) return { name, failedChildren: 0 };

  const gmail = await getMailService();
  const children = childLabelsOf(labels, label);
  await gmail.updateLabel(label.id, name);

  let failedChildren = 0;
  for (const child of children) {
    try {
      await gmail.updateLabel(child.id, `${name}${child.name.slice(label.name.length)}`);
    } catch {
      failedChildren++;
    }
  }

  const { scope, setScope } = useSearchStore.getState();
  if (scope?.kind === 'label' && scope.labelId === label.id) setScope({ ...scope, name });

  await useLabelsStore.getState().load();
  return { name, failedChildren };
};

export const deleteLabel = async (label: MailLabel): Promise<void> => {
  const gmail = await getMailService();
  await gmail.deleteLabel(label.id);

  const app = useAppStore.getState();
  const copies = [...app.emails.inbox, ...app.emails.sent, ...app.search.results];
  const touched = new Set<string>();
  for (const email of copies) {
    if (touched.has(email.id) || !email.labels.includes(label.id)) continue;
    touched.add(email.id);
    app.updateEmail(email.id, { labels: email.labels.filter((id) => id !== label.id) });
  }

  const { scope } = useSearchStore.getState();
  if (scope?.kind === 'label' && scope.labelId === label.id) useAppStore.getState().clearSearch();

  await useLabelsStore.getState().load();
};
