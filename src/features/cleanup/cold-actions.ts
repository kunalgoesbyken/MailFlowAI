import { toast } from 'sonner';
import { plural } from '@/lib/plural';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import { COLD_LABEL_NAME } from './actions';
import { borderlineForAi, toColdCandidate, type ColdRow } from './cold';
import { toastError } from '@/lib/error-message';
import { runLabelChange } from './label-change';
import type { Plan } from './plan';
import { cleanupService } from './service';
import { useCleanupStore } from './store';

const KNOWN_CORRESPONDENT_SCAN = 300;

export const analyzeCold = async (): Promise<void> => {
  const { patch } = useCleanupStore.getState();
  patch({ busy: true });
  try {
    const known = await cleanupService.loadKnownCorrespondents(KNOWN_CORRESPONDENT_SCAN);
    if (useCleanupStore.getState().phase === 'ready') patch({ knownCorrespondents: known });
  } catch (error) {
    toastError(error, 'Could not read your sent mail');
  } finally {
    patch({ busy: false });
  }
};

export const askAiAboutBorderline = async (rows: ColdRow[]): Promise<void> => {
  const pending = borderlineForAi(rows);
  if (pending.length === 0) return;
  const { patch } = useCleanupStore.getState();
  patch({ busy: true });
  try {
    const sent = new Set(pending.map((row) => row.message.id));
    const verdicts = await cleanupService.classifyCold(pending.map((row) => toColdCandidate(row.message)));
    const merged = new Map(useCleanupStore.getState().verdicts);
    for (const verdict of verdicts) {
      if (sent.has(verdict.id)) merged.set(verdict.id, verdict);
    }
    patch({ verdicts: merged });
  } catch (error) {
    toastError(error, 'AI check failed');
  } finally {
    patch({ busy: false });
  }
};

export const planColdLabel = (rows: ColdRow[]): Plan | null => {
  const { selectedCold, archiveCold: archive } = useCleanupStore.getState();
  const visible = new Set(rows.map((row) => row.message.id));
  const ids = [...selectedCold].filter((id) => visible.has(id));
  if (ids.length === 0) {
    toast.info('Select at least one email');
    return null;
  }
  return {
    title: `Label ${plural(ids.length, 'email')} as cold?`,
    lines: [
      `${plural(ids.length, 'email')} get the "${COLD_LABEL_NAME}" label.`,
      archive ? 'They are also removed from your inbox (archived).' : 'They stay in your inbox.',
    ],
    confirmLabel: archive ? 'Label and archive' : 'Label',
    destructive: false,
    run: async () => {
      const { patch } = useCleanupStore.getState();
      try {
        const labelId = useCleanupStore.getState().coldLabelId ?? (await cleanupService.ensureColdLabel());
        patch({ coldLabelId: labelId, selectedCold: new Set() });
        await runLabelChange(ids, { add: [labelId], remove: archive ? [SYSTEM_LABEL.inbox] : [] }, 'Labelled');
      } catch (error) {
        toastError(error, 'Could not create the label');
      }
    },
  };
};
