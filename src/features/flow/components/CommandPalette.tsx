import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type RefObject } from 'react';
import { Command as CommandPrimitive } from 'cmdk';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { toastError } from '@/lib/error-message';
import { senderLabel } from '@/lib/sender';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store';
import { FOLDERS, type Email } from '@/types/email';
import { byGroupOrder, getCommands, subscribeCommands, type Command } from '../commands';
import { useFlowStore, useOverlayOpen } from '../flow-store';
import { bestFuzzyScore } from '../fuzzy';

const COMMAND_LIMIT = 8;
const ACTIVE_DESCENDANT = 'aria-activedescendant';
const EMAIL_LIMIT = 6;

type PaletteItem = {
  key: string;
  title: string;
  group: string;
  detail?: string;
  shortcut?: string;
  select: () => Promise<void>;
};

type Nested = {
  title: string;
  commands: Command[];
};

const rankCommands = (query: string, commands: Command[]): Command[] => {
  const available = commands.filter((command) => !command.isAvailable || command.isAvailable());
  if (!query.trim()) return byGroupOrder(available);

  const scored: { command: Command; score: number }[] = [];
  for (const command of available) {
    const score = bestFuzzyScore(query, [command.title, `${command.group} ${command.title}`, ...(command.keywords ?? [])]);
    if (score !== null) scored.push({ command, score });
  }
  return scored.sort((a, b) => b.score - a.score).map(({ command }) => command);
};

const rankEmails = (query: string, emails: Email[]): Email[] => {
  if (!query.trim()) return [];

  const scored: { email: Email; score: number }[] = [];
  const seen = new Set<string>();
  for (const email of emails) {
    if (seen.has(email.id)) continue;
    seen.add(email.id);
    const score = bestFuzzyScore(query, [email.subject, email.from.name ?? '', email.from.email, email.snippet]);
    if (score !== null) scored.push({ email, score });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, EMAIL_LIMIT).map(({ email }) => email);
};

const statusText = (busy: boolean, count: number): string => {
  if (busy) return 'Working...';
  return count === 0 ? 'No matching commands or emails' : `${count} results`;
};

const useActiveDescendant = (root: RefObject<HTMLDivElement | null>): void => {
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const sync = () => {
      const input = node.querySelector('[cmdk-input]');
      const active = node.querySelector('[cmdk-item][aria-selected="true"]');
      if (!input) return;
      if (active?.id) input.setAttribute(ACTIVE_DESCENDANT, active.id);
      else input.removeAttribute(ACTIVE_DESCENDANT);
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(node, { subtree: true, childList: true, attributeFilter: ['aria-selected'] });
    return () => observer.disconnect();
  }, [root]);
};

function PaletteBody({ onOpenEmail }: { onOpenEmail: (email: Email) => void }) {
  const commands = useSyncExternalStore(subscribeCommands, getCommands, getCommands);
  const loadedEmails = useAppStore((state) => state.emails);
  const searchResults = useAppStore((state) => state.search.results);
  const selectedEmailId = useAppStore((state) => state.selectedEmailId);
  const closeOverlay = useFlowStore((state) => state.closeOverlay);

  const [query, setQuery] = useState('');
  const [nested, setNested] = useState<Nested | null>(null);
  const [busy, setBusy] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  useActiveDescendant(rootRef);

  const runCommand = async (command: Command): Promise<void> => {
    setBusy(true);
    try {
      const result = await command.run();
      if (Array.isArray(result)) {
        setNested({ title: command.title, commands: result });
        setQuery('');
      } else if (useFlowStore.getState().overlay?.kind === 'palette') {
        closeOverlay();
      }
    } catch (error) {
      toastError(error, 'That action failed');
      closeOverlay();
    } finally {
      setBusy(false);
    }
  };

  const items = useMemo<PaletteItem[]>(() => {
    const source = nested ? nested.commands : commands;
    const commandItems = rankCommands(query, source)
      .slice(0, query.trim() && !nested ? COMMAND_LIMIT : undefined)
      .map((command): PaletteItem => ({
        key: command.id,
        title: command.title,
        group: command.group,
        shortcut: command.shortcut,
        select: () => runCommand(command),
      }));

    const emailItems = nested
      ? []
      : rankEmails(query, [...FOLDERS.flatMap((folder) => loadedEmails[folder]), ...searchResults]).map(
          (email): PaletteItem => ({
            key: `email:${email.id}`,
            title: email.subject || '(no subject)',
            group: 'Email',
            detail: senderLabel(email.from),
            select: async () => {
              closeOverlay();
              onOpenEmail(email);
            },
          })
        );

    return [...commandItems, ...emailItems];
  }, [query, nested, commands, loadedEmails, searchResults, selectedEmailId]);

  const choose = (item: PaletteItem): void => {
    if (!busy) void item.select();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.nativeEvent.isComposing || event.key !== 'Backspace' || query || !nested) return;
    event.preventDefault();
    setNested(null);
  };

  return (
    <CommandPrimitive
      ref={rootRef}
      label="Search commands and emails"
      shouldFilter={false}
      loop
      vimBindings={false}
      onKeyDown={handleKeyDown}
    >
      <div className="flex h-16 items-center gap-2 border-b border-line pl-3 pr-14">
        {nested && <span className="shrink-0 rounded bg-chip px-1.5 py-0.5 text-xs">{nested.title}</span>}
        <CommandPrimitive.Input
          autoFocus
          value={query}
          onValueChange={setQuery}
          placeholder={nested ? 'Filter...' : 'Type a command or search your email'}
          className="h-10 w-full rounded-md bg-transparent px-3 text-sm placeholder:text-ink-muted pointer-coarse:h-11 pointer-coarse:text-base"
        />
      </div>

      <CommandPrimitive.List label="Results" className="max-h-84 overflow-y-auto p-2 pointer-coarse:max-h-92">
        {items.map((item) => (
          <CommandPrimitive.Item
            key={item.key}
            value={item.key}
            onSelect={() => choose(item)}
            className="flex min-h-10 cursor-pointer items-center gap-3 rounded px-3 py-2 text-sm aria-selected:bg-hover pointer-coarse:min-h-11"
          >
            <span className="min-w-0 flex-1 truncate">
              {item.title}
              {item.detail && <span className="ml-2 text-ink-muted">{item.detail}</span>}
            </span>
            <span className="shrink-0 text-xs text-ink-muted">{item.group}</span>
            {item.shortcut && <kbd className="shrink-0 rounded border border-line px-1.5 text-xs">{item.shortcut}</kbd>}
          </CommandPrimitive.Item>
        ))}
      </CommandPrimitive.List>

      <p role="status" className={cn('px-4 py-3 text-sm text-ink-muted', items.length > 0 && 'sr-only')}>
        {statusText(busy, items.length)}
      </p>
    </CommandPrimitive>
  );
}

export function CommandPalette({ onOpenEmail }: { onOpenEmail: (email: Email) => void }) {
  const isOpen = useOverlayOpen('palette');
  const closeOverlay = useFlowStore((state) => state.closeOverlay);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && closeOverlay()}>
      <DialogContent className="top-[20%] max-w-xl translate-y-0 gap-0 p-0">
        <DialogTitle className="sr-only">Command palette</DialogTitle>
        <DialogDescription className="sr-only">
          Search commands and loaded emails. Use the arrow keys to move, Enter to run, Escape to close.
        </DialogDescription>
        {isOpen && <PaletteBody onOpenEmail={onOpenEmail} />}
      </DialogContent>
    </Dialog>
  );
}
