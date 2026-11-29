import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAppStore } from '@/store';
import type { Folder } from '@/types/email';
import { formatCount } from '@/lib/format';
import { toastError } from '@/lib/error-message';
import { Button } from '@/components/ui/button';
import { getMailProvider } from '@/features/flow/mail-service';
import { FOLDER_META } from '@/features/mail/folders';
import { loadFolderUpTo } from '@/features/mail/mailbox';
import { useProviderCapabilities } from '@/features/mail/useProviderCapabilities';
import { useMultiSelect } from '../multi-select';

const SELECT_ALL_LIMIT = 1000;

const useFolderTotal = (folder: Folder): number | null => {
  const { counts } = useProviderCapabilities();
  const scope = FOLDER_META[folder].scope;
  const [total, setTotal] = useState<number | null>(null);

  useEffect(() => {
    setTotal(null);
    if (!counts || scope.kind !== 'system') return;
    const controller = new AbortController();
    getMailProvider()
      .then(({ labels }) => labels.counts(scope.label, controller.signal))
      .then((result) => setTotal(result?.total ?? null))
      .catch(() => undefined);
    return () => controller.abort();
  }, [counts, scope]);

  return total;
};

type SelectAllBannerProps = {
  folder: Folder;
  visibleCount: number;
  selectedCount: number;
};

export function SelectAllBanner({ folder, visibleCount, selectedCount }: SelectAllBannerProps) {
  const loadedCount = useAppStore((state) => state.emails[folder].length);
  const hasMore = useAppStore((state) => state.pagination[folder].nextPageToken !== null);
  const replace = useMultiSelect((state) => state.replace);
  const total = useFolderTotal(folder);
  const [busy, setBusy] = useState(false);
  const [selectedEverything, setSelectedEverything] = useState(false);
  const title = FOLDER_META[folder].title;
  const isWholeView = visibleCount === loadedCount && selectedCount === visibleCount && visibleCount > 0;

  useEffect(() => {
    if (!isWholeView) setSelectedEverything(false);
  }, [isWholeView]);

  const selectEverything = async (): Promise<void> => {
    setBusy(true);
    try {
      await loadFolderUpTo(folder, SELECT_ALL_LIMIT);
      const everything = useAppStore.getState().emails[folder];
      replace(everything.slice(0, SELECT_ALL_LIMIT).map((email) => email.id));
      setSelectedEverything(true);
      if (everything.length > SELECT_ALL_LIMIT) toast.info(`Selected the first ${formatCount(SELECT_ALL_LIMIT)} messages.`);
    } catch (error) {
      toastError(error, 'Could not select every message');
    } finally {
      setBusy(false);
    }
  };

  if (!isWholeView || (!hasMore && !selectedEverything)) return null;

  return (
    <p role="status" className="flex flex-wrap items-center justify-center gap-x-2 border-b border-line bg-surface-muted px-4 py-2 text-sm">
      {selectedEverything ? (
        <span>{`All ${formatCount(selectedCount)} messages in ${title} are selected.`}</span>
      ) : (
        <>
          <span>{`All ${formatCount(selectedCount)} loaded messages are selected.`}</span>
          <Button variant="link" size="inline" loading={busy} onClick={() => void selectEverything()}>
            {total === null ? `Select all messages in ${title}` : `Select all ${formatCount(total)} messages in ${title}`}
          </Button>
        </>
      )}
    </p>
  );
}
