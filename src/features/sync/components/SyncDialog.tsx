import { useRef, type ChangeEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Notice } from '@/components/ui/notice';
import { useFlowStore, useOverlayOpen } from '@/features/flow/flow-store';
import { toastError } from '@/lib/error-message';
import { formatWhen } from '@/lib/format';
import { SYNC_LABEL } from '@/services/mail/label-name';
import { syncNow, useSyncStatus } from '../engine';
import { exportSettings, importSettings } from '../transfer';

const FILE_ACCEPT = 'application/json,.json';

function SyncBody() {
  const phase = useSyncStatus((state) => state.phase);
  const syncedAt = useSyncStatus((state) => state.syncedAt);
  const error = useSyncStatus((state) => state.error);
  const fileInput = useRef<HTMLInputElement>(null);

  const exportFile = async () => {
    try {
      await exportSettings();
      toast.success('Settings exported');
    } catch (cause) {
      toastError(cause, 'Could not export your settings');
    }
  };

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const [file] = event.target.files ?? [];
    event.target.value = '';
    if (!file) return;
    try {
      await importSettings(file);
      toast.success('Settings imported');
    } catch (cause) {
      toastError(cause, 'Could not import this file');
    }
  };

  return (
    <>
      {error ? (
        <Notice variant="error" className="rounded">
          {error}
        </Notice>
      ) : (
        <p role="status" className="text-sm text-ink-muted">
          {phase === 'syncing' ? 'Syncing...' : syncedAt ? `Last synced ${formatWhen(syncedAt)}` : 'Not synced yet.'}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => void syncNow()} loading={phase === 'syncing'}>
          Sync now
        </Button>
        <Button type="button" variant="outline" onClick={() => void exportFile()}>
          Export settings
        </Button>
        <Button type="button" variant="outline" onClick={() => fileInput.current?.click()}>
          Import settings
        </Button>
        <input ref={fileInput} type="file" accept={FILE_ACCEPT} aria-label="Settings file" className="sr-only" tabIndex={-1} onChange={(event) => void importFile(event)} />
      </div>
    </>
  );
}

export function SyncDialog() {
  const isOpen = useOverlayOpen('sync');
  const closeOverlay = useFlowStore((state) => state.closeOverlay);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && closeOverlay()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Sync and backup</DialogTitle>
          <DialogDescription>
            Your automations, snoozes, reminders, snippets, writing style and sort settings are saved as one small hidden message in your own
            Gmail, under the label {SYNC_LABEL}. A new device or a cleared browser gets them back when you sign in. Signing out removes this
            browser's copy only. Import adds a file's settings to what you already have.
          </DialogDescription>
        </DialogHeader>
        {isOpen && <SyncBody />}
      </DialogContent>
    </Dialog>
  );
}
