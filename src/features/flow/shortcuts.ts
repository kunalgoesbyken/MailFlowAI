import { TRIGGER_PREFIX } from './snippets';

export const SHORTCUT_KEYS = {
  palette: 'k',
  help: '?',
  compose: 'c',
  search: '/',
  back: 'Escape',
  next: 'j',
  previous: 'k',
  reply: 'r',
  forward: 'f',
  star: 's',
  archive: 'e',
  snooze: 'h',
  markUnread: 'u',
  trash: '#',
} as const;

type ShortcutGroup = {
  title: string;
  items: { keys: string[]; label: string }[];
};

type KeyInput = Pick<KeyboardEvent, 'key' | 'code' | 'shiftKey' | 'isComposing'>;

const IME_PROCESS_KEY = 'Process';
const LETTER_CODE_PREFIX = 'Key';
const LETTER_CODE_LENGTH = LETTER_CODE_PREFIX.length + 1;
const FIRST_PRINTABLE_ASCII = 0x20;
const LAST_PRINTABLE_ASCII = 0x7e;

const isPrintableAscii = (key: string): boolean => {
  const code = key.codePointAt(0) ?? 0;
  return key.length === 1 && code >= FIRST_PRINTABLE_ASCII && code <= LAST_PRINTABLE_ASCII;
};

const isNamedKey = (key: string): boolean => key.length > 1 && [...key].every(isPrintableAscii);

const latinLetterOf = (code: string): string | null =>
  code.startsWith(LETTER_CODE_PREFIX) && code.length === LETTER_CODE_LENGTH ? code.slice(LETTER_CODE_PREFIX.length).toLowerCase() : null;

export const shortcutKey = (event: KeyInput): string | null => {
  if (event.isComposing || event.key === IME_PROCESS_KEY) return null;
  if (isPrintableAscii(event.key) || isNamedKey(event.key)) return event.key;
  const letter = latinLetterOf(event.code);
  if (!letter) return null;
  return event.shiftKey ? letter.toUpperCase() : letter;
};

export const getModifierKey = (): string =>
  typeof navigator !== 'undefined' && navigator.userAgent.includes('Mac') ? 'Cmd' : 'Ctrl';

export const getShortcutGroups = (): ShortcutGroup[] => [
  {
    title: 'General',
    items: [
      { keys: [getModifierKey(), SHORTCUT_KEYS.palette.toUpperCase()], label: 'Open the command palette' },
      { keys: [SHORTCUT_KEYS.help], label: 'Show keyboard shortcuts' },
      { keys: [SHORTCUT_KEYS.compose], label: 'Compose a new message' },
      { keys: [SHORTCUT_KEYS.search], label: 'Search' },
      { keys: ['Esc'], label: 'Close or go back' },
      { keys: [getModifierKey(), 'Enter'], label: 'Send from the composer' },
    ],
  },
  {
    title: 'Move around',
    items: [
      { keys: [SHORTCUT_KEYS.next], label: 'Next email' },
      { keys: [SHORTCUT_KEYS.previous], label: 'Previous email' },
    ],
  },
  {
    title: 'Act on the open email',
    items: [
      { keys: [SHORTCUT_KEYS.reply], label: 'Reply' },
      { keys: [SHORTCUT_KEYS.forward], label: 'Forward' },
      { keys: [SHORTCUT_KEYS.star], label: 'Star or unstar' },
      { keys: [SHORTCUT_KEYS.archive], label: 'Archive' },
      { keys: [SHORTCUT_KEYS.snooze], label: 'Snooze' },
      { keys: [SHORTCUT_KEYS.markUnread], label: 'Mark unread' },
      { keys: [SHORTCUT_KEYS.trash], label: 'Move to trash' },
    ],
  },
  {
    title: 'In the composer',
    items: [{ keys: [`${TRIGGER_PREFIX}trigger`, 'Space'], label: 'Expand a snippet' }],
  },
];
