import { useEffect, useState } from 'react';
import { Eye, EyeOff, MoreHorizontal, Plus, Tag } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { IconButton } from '@/components/ui/icon-button';
import { registerCommands } from '@/features/flow/commands';
import { getActionTargets } from '@/features/flow/selection';
import { filterByLabel } from '@/features/search/run';
import { activeLabelId, useSearchStore } from '@/features/search/store';
import { createLabel, renameLabel } from '../actions';
import { applyLabelCommands, goToLabelCommands } from '../commands';
import { isEditableLabel, isFolderLabel, useLabelsStore, type MailLabel } from '../store';
import { DeleteLabelDialog } from './DeleteLabelDialog';
import { LabelNameDialog } from './LabelNameDialog';

type NameDialog = { mode: 'create' } | { mode: 'rename'; label: MailLabel };

export function LabelsSection() {
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);
  const labels = useLabelsStore((state) => state.labels);
  const status = useLabelsStore((state) => state.status);
  const showInternal = useLabelsStore((state) => state.showInternal);
  const setShowInternal = useLabelsStore((state) => state.setShowInternal);
  const load = useLabelsStore((state) => state.load);
  const searchedLabelId = useSearchStore((state) => activeLabelId(state.active));
  const isSearchMode = useAppStore((state) => state.search.isSearchMode);
  const [nameDialog, setNameDialog] = useState<NameDialog | null>(null);
  const [deleting, setDeleting] = useState<MailLabel | null>(null);

  useEffect(() => {
    if (isAuthenticated) void load();
  }, [isAuthenticated, load]);

  useEffect(
    () =>
      registerCommands([
        {
          id: 'go-label',
          title: 'Go to label...',
          group: 'Go to',
          keywords: ['filter', 'tag', 'folder'],
          isAvailable: () => useAppStore.getState().isAuthenticated,
          run: goToLabelCommands,
        },
        {
          id: 'apply-label',
          title: 'Apply label...',
          group: 'Email',
          keywords: ['tag', 'folder'],
          isAvailable: () => getActionTargets().length > 0,
          run: applyLabelCommands,
        },
        {
          id: 'create-label',
          title: 'Create label',
          group: 'Labels',
          keywords: ['new label', 'tag', 'folder'],
          isAvailable: () => useAppStore.getState().isAuthenticated,
          run: () => setNameDialog({ mode: 'create' }),
        },
      ]),
    []
  );

  if (!isAuthenticated) return null;

  const visible = showInternal ? labels.filter((label) => !isFolderLabel(label)) : labels.filter(isEditableLabel);
  const currentLabelId = isSearchMode ? searchedLabelId : null;

  const submitName = async (name: string): Promise<void> => {
    if (nameDialog?.mode === 'rename') {
      const result = await renameLabel(nameDialog.label, name);
      if (result.failedChildren > 0) {
        toast.warning(`Renamed to "${result.name}", but ${result.failedChildren} nested labels kept their old names`);
      } else {
        toast.success(`Renamed to "${result.name}"`);
      }
      return;
    }
    const created = await createLabel(name);
    toast.success(`Created "${created.name}"`);
  };

  return (
    <section aria-label="Labels" className="mt-3 flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-1 px-3 pb-1">
        <h2 className="flex-1 text-sm font-medium text-ink">Labels</h2>
        <IconButton
          size="sm"
          icon={showInternal ? EyeOff : Eye}
          label={showInternal ? 'Hide system and MailFlow labels' : 'Show system and MailFlow labels'}
          aria-pressed={showInternal}
          onClick={() => setShowInternal(!showInternal)}
        />
        <IconButton size="sm" icon={Plus} label="New label" onClick={() => setNameDialog({ mode: 'create' })} />
      </div>

      <ul className="min-h-0 flex-1 overflow-y-auto">
        {status === 'loading' && labels.length === 0 && <li className="px-6 py-1 text-xs text-ink-muted">Loading labels...</li>}
        {status === 'error' && (
          <li className="px-6 py-1 text-xs text-error">
            Could not load labels.{' '}
            <Button variant="link" size="inline" onClick={() => void load()}>
              Retry
            </Button>
          </li>
        )}
        {status === 'ready' && visible.length === 0 && <li className="px-6 py-1 text-xs text-ink-muted">No labels yet</li>}
        {visible.map((label) => (
          <li key={label.id} className="group flex items-center">
            <button
              type="button"
              onClick={() => void filterByLabel(label.id, label.name)}
              aria-current={currentLabelId === label.id ? 'page' : undefined}
              title={label.name}
              className={cn(
                'flex min-h-8 min-w-0 flex-1 items-center gap-4 rounded-e-full ps-6 pe-3 text-sm',
                currentLabelId === label.id
                  ? 'bg-selected font-semibold'
                  : 'text-ink hover:bg-hover'
              )}
            >
              <Tag className="size-4 shrink-0" />
              <span className="truncate">{label.name}</span>
            </button>
            {isEditableLabel(label) && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <IconButton
                    size="sm"
                    icon={MoreHorizontal}
                    label={`More actions for ${label.name}`}
                    className="opacity-0 focus:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100"
                  />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => setNameDialog({ mode: 'rename', label })}>Rename</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setDeleting(label)} className="text-error">
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </li>
        ))}
      </ul>

      <LabelNameDialog
        key={nameDialog?.mode === 'rename' ? nameDialog.label.id : 'create'}
        open={nameDialog !== null}
        title={nameDialog?.mode === 'rename' ? 'Rename label' : 'New label'}
        description={
          nameDialog?.mode === 'rename'
            ? 'Renames the label. Nested labels move with it.'
            : 'Creates the label. Use a slash, like Clients/Acme, to nest it.'
        }
        initialName={nameDialog?.mode === 'rename' ? nameDialog.label.name : ''}
        submitLabel={nameDialog?.mode === 'rename' ? 'Rename' : 'Create'}
        onSubmit={submitName}
        onClose={() => setNameDialog(null)}
      />
      <DeleteLabelDialog label={deleting} onClose={() => setDeleting(null)} />
    </section>
  );
}
