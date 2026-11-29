import { useEffect, useState } from 'react';
import { Eye, EyeOff, MoreHorizontal, Plus, Tag } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { registerCommands } from '@/features/flow/commands';
import { getSelectedEmail } from '@/features/flow/selection';
import { filterByLabel } from '@/features/search/run';
import { activeLabelId, useSearchStore } from '@/features/search/store';
import { createLabel, renameLabel } from '../actions';
import { applyLabelCommands, goToLabelCommands } from '../commands';
import { isEditableLabel, useLabelsStore, type MailLabel } from '../store';
import { DeleteLabelDialog } from './DeleteLabelDialog';
import { LabelNameDialog } from './LabelNameDialog';

const ICON_BUTTON =
  'flex size-6 items-center justify-center rounded-full text-neutral-600 hover:bg-neutral-200/70 pointer-coarse:size-11 dark:text-neutral-400 dark:hover:bg-neutral-800';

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
          isAvailable: () => getSelectedEmail() !== null,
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

  const visible = showInternal ? labels : labels.filter(isEditableLabel);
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
        <h2 className="flex-1 text-sm font-medium text-neutral-700 dark:text-neutral-300">Labels</h2>
        <button
          type="button"
          onClick={() => setShowInternal(!showInternal)}
          aria-pressed={showInternal}
          title={showInternal ? 'Hide system and MailFlow labels' : 'Show system and MailFlow labels'}
          aria-label={showInternal ? 'Hide system and MailFlow labels' : 'Show system and MailFlow labels'}
          className={ICON_BUTTON}
        >
          {showInternal ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
        <button
          type="button"
          onClick={() => setNameDialog({ mode: 'create' })}
          title="New label"
          aria-label="New label"
          className={ICON_BUTTON}
        >
          <Plus className="size-4" />
        </button>
      </div>

      <ul className="min-h-0 flex-1 overflow-y-auto">
        {status === 'loading' && labels.length === 0 && <li className="px-6 py-1 text-xs text-neutral-600 dark:text-neutral-400">Loading labels...</li>}
        {status === 'error' && (
          <li className="px-6 py-1 text-xs text-error-ink">
            Could not load labels.{' '}
            <button type="button" className="underline" onClick={() => void load()}>
              Retry
            </button>
          </li>
        )}
        {status === 'ready' && visible.length === 0 && <li className="px-6 py-1 text-xs text-neutral-600 dark:text-neutral-400">No labels yet</li>}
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
                  ? 'bg-[var(--nav-active,var(--color-accent-100))] font-semibold dark:bg-[var(--nav-active,var(--color-accent-700))]'
                  : 'text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-900'
              )}
            >
              <Tag className="size-4 shrink-0" />
              <span className="truncate">{label.name}</span>
            </button>
            {isEditableLabel(label) && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={`More actions for ${label.name}`}
                    className={cn(ICON_BUTTON, 'opacity-0 focus:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100')}
                  >
                    <MoreHorizontal className="size-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => setNameDialog({ mode: 'rename', label })}>Rename</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setDeleting(label)} className="text-error-ink">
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
            ? 'Renames the label in Gmail. Nested labels move with it.'
            : 'Creates the label in Gmail. Use a slash, like Clients/Acme, to nest it.'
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
