import { create } from 'zustand';
import { useAppStore } from '@/store';
import { getMailProvider } from '@/features/flow/mail-service';
import { FOLDER_META } from '@/features/mail/folders';
import { isSyncLabelName } from '@/services/mail/label-name';
import { systemLabelName } from '@/services/mail/system-labels';
import { LABEL_PREFIX } from '@/features/triage/categories';

export type MailLabel = { id: string; name: string; type: 'system' | 'user' };

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

type LabelsState = {
  labels: MailLabel[];
  status: LoadStatus;
  showInternal: boolean;
  setShowInternal: (showInternal: boolean) => void;
  load: () => Promise<void>;
  reset: () => void;
};

const NESTING_SEPARATOR = '/';

const isInternalLabel = (label: MailLabel): boolean =>
  label.type === 'system' || label.name.startsWith(LABEL_PREFIX);

const FOLDER_LABEL_IDS: ReadonlySet<string> = new Set(
  Object.values(FOLDER_META).flatMap(({ scope }) => (scope.kind === 'system' ? [scope.label] : []))
);

export const isFolderLabel = (label: MailLabel): boolean => label.type === 'system' && FOLDER_LABEL_IDS.has(label.id);

export const isEditableLabel = (label: MailLabel): boolean => !isInternalLabel(label);

export const appliedLabelsOf = (labels: MailLabel[], emailLabels: string[]): MailLabel[] =>
  labels.filter((label) => isEditableLabel(label) && emailLabels.includes(label.id));

export const childLabelsOf = (labels: MailLabel[], parent: MailLabel): MailLabel[] =>
  labels.filter((label) => label.id !== parent.id && label.name.startsWith(`${parent.name}${NESTING_SEPARATOR}`));

const byName = (a: MailLabel, b: MailLabel): number => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

let latestLoad = 0;

export const useLabelsStore = create<LabelsState>((set) => ({
  labels: [],
  status: 'idle',
  showInternal: false,
  setShowInternal: (showInternal) => set({ showInternal }),
  load: async () => {
    const load = ++latestLoad;
    set((state) => ({ status: state.status === 'ready' ? 'ready' : 'loading' }));
    try {
      const provider = await getMailProvider();
      const labels = (await provider.labels.list())
        .filter((label) => typeof label.id === 'string' && typeof label.name === 'string' && !isSyncLabelName(label.name))
        .map(({ id, name, system }): MailLabel => ({ id, name: system ? systemLabelName(id) : name, type: system ? 'system' : 'user' }))
        .sort(byName);
      if (load === latestLoad) set({ labels, status: 'ready' });
    } catch {
      if (load === latestLoad) set({ status: 'error' });
    }
  },
  reset: () => {
    latestLoad++;
    set({ labels: [], status: 'idle' });
  },
}));

useAppStore.subscribe((state, previous) => {
  if (state.user?.emailAddress !== previous.user?.emailAddress) useLabelsStore.getState().reset();
});
