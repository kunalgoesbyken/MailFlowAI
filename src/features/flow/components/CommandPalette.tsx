import { useEffect, useId, useMemo, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { getCommands, subscribeCommands, type Command } from '../commands';
import { useFlowStore, useOverlayOpen } from '../flow-store';
import { bestFuzzyScore } from '../fuzzy';

const COMMAND_LIMIT = 8;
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
  if (!query.trim()) return available;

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

function PaletteBody({ onOpenEmail }: { onOpenEmail: (email: Email) => void }) {
  const listId = useId();
  const commands = useSyncExternalStore(subscribeCommands, getCommands, getCommands);
  const inbox = useAppStore((state) => state.emails.inbox);
  const sent = useAppStore((state) => state.emails.sent);
  const searchResults = useAppStore((state) => state.search.results);
  const selectedEmailId = useAppStore((state) => state.selectedEmailId);
  const closeOverlay = useFlowStore((state) => state.closeOverlay);

  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [nested, setNested] = useState<Nested | null>(null);
  const [busy, setBusy] = useState(false);

  const runCommand = async (command: Command): Promise<void> => {
    setBusy(true);
    try {
      const result = await command.run();
      if (Array.isArray(result)) {
        setNested({ title: command.title, commands: result });
        setQuery('');
        setActive(0);
      } else if (useFlowStore.getState().overlay?.kind === 'palette') {
        closeOverlay();
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'That action failed');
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
      : rankEmails(query, [...inbox, ...sent, ...searchResults]).map(
          (email): PaletteItem => ({
            key: `email:${email.id}`,
            title: email.subject || '(no subject)',
            group: 'Email',
            detail: email.from.name || email.from.email,
            select: async () => {
              closeOverlay();
              onOpenEmail(email);
            },
          })
        );

    return [...commandItems, ...emailItems];
  }, [query, nested, commands, inbox, sent, searchResults, selectedEmailId]);

  const activeIndex = Math.min(active, Math.max(items.length - 1, 0));
  const optionId = (index: number) => `${listId}-option-${index}`;

  useEffect(() => {
    document.getElementById(optionId(activeIndex))?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, items]);

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (items.length === 0) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((activeIndex + step + items.length) % items.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const item = items[activeIndex];
      if (item && !busy) void item.select();
    } else if (event.key === 'Backspace' && !query && nested) {
      event.preventDefault();
      setNested(null);
      setActive(0);
    }
  };

  return (
    <>
      <div className="flex items-center gap-2 border-b border-neutral-200 px-4 dark:border-neutral-800">
        {nested && <span className="shrink-0 rounded bg-neutral-100 px-1.5 py-0.5 text-xs dark:bg-neutral-800">{nested.title}</span>}
        <input
          autoFocus
          role="combobox"
          aria-label="Search commands and emails"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={items.length ? optionId(activeIndex) : undefined}
          aria-autocomplete="list"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={handleKeyDown}
          placeholder={nested ? 'Filter...' : 'Type a command or search your email'}
          className="h-12 w-full bg-transparent text-sm placeholder:text-neutral-500 pointer-coarse:text-base"
        />
      </div>

      <ul id={listId} role="listbox" aria-label="Results" className="max-h-80 overflow-y-auto p-1">
        {items.map((item, index) => (
          <li
            key={item.key}
            id={optionId(index)}
            role="option"
            aria-selected={index === activeIndex}
            onMouseMove={() => setActive(index)}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => void item.select()}
            className={cn(
              'flex cursor-pointer items-center gap-3 rounded px-3 py-2 text-sm',
              index === activeIndex && 'bg-neutral-100 dark:bg-neutral-800'
            )}
          >
            <span className="min-w-0 flex-1 truncate">
              {item.title}
              {item.detail && <span className="ml-2 text-neutral-600 dark:text-neutral-400">{item.detail}</span>}
            </span>
            <span className="shrink-0 text-xs text-neutral-600 dark:text-neutral-400">{item.group}</span>
            {item.shortcut && <kbd className="shrink-0 rounded border border-neutral-300 px-1.5 text-xs dark:border-neutral-700">{item.shortcut}</kbd>}
          </li>
        ))}
      </ul>

      <p role="status" className={cn('px-4 py-3 text-sm text-neutral-600 dark:text-neutral-400', items.length > 0 && 'sr-only')}>
        {busy ? 'Working...' : items.length === 0 ? 'No matching commands or emails' : `${items.length} results`}
      </p>
    </>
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
