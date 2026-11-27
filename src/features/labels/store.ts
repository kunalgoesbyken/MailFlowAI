import { create } from 'zustand';
import { useAppStore } from '@/store';
import { getMailService } from '@/features/flow/mail-service';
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

export const isInternalLabel = (label: MailLabel): boolean =>
  label.type === 'system' || label.name.startsWith(LABEL_PREFIX);

export const isEditableLabel = (label: MailLabel): boolean => !isInternalLabel(label);

export const childLabelsOf = (labels: MailLabel[], parent: MailLabel): MailLabel[] =>
  labels.filter((label) => label.id !== parent.id && label.name.startsWith(`${parent.name}${NESTING_SEPARATOR}`));

export const sameName = (a: string, b: string): boolean => a.localeCompare(b, undefined, { sensitivity: 'accent' }) === 0;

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
      const gmail = await getMailService();
      const labels = (await gmail.listLabels())
        .filter((label) => typeof label.id === 'string' && typeof label.name === 'string')
        .map(({ id, name, type }): MailLabel => ({ id, name, type: type === 'system' ? 'system' : 'user' }))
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

export const labelName = (id: string): string | undefined =>
  useLabelsStore.getState().labels.find((label) => label.id === id)?.name;

useAppStore.subscribe((state, previous) => {
  if (state.user?.emailAddress !== previous.user?.emailAddress) useLabelsStore.getState().reset();
});
