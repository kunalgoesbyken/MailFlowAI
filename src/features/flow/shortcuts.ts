export type ShortcutGroup = {
  title: string;
  items: { keys: string[]; label: string }[];
};

export const getModifierKey = (): string =>
  typeof navigator !== 'undefined' && navigator.userAgent.includes('Mac') ? 'Cmd' : 'Ctrl';

export const getShortcutGroups = (): ShortcutGroup[] => [
  {
    title: 'General',
    items: [
      { keys: [getModifierKey(), 'K'], label: 'Open the command palette' },
      { keys: ['?'], label: 'Show keyboard shortcuts' },
      { keys: ['c'], label: 'Compose a new message' },
      { keys: ['/'], label: 'Search' },
      { keys: ['Esc'], label: 'Close or go back' },
      { keys: [getModifierKey(), 'Enter'], label: 'Send from the composer' },
    ],
  },
  {
    title: 'Move around',
    items: [
      { keys: ['j'], label: 'Next email' },
      { keys: ['k'], label: 'Previous email' },
    ],
  },
  {
    title: 'Act on the open email',
    items: [
      { keys: ['r'], label: 'Reply' },
      { keys: ['f'], label: 'Forward' },
      { keys: ['s'], label: 'Star or unstar' },
      { keys: ['e'], label: 'Archive' },
      { keys: ['h'], label: 'Snooze' },
      { keys: ['u'], label: 'Mark unread' },
      { keys: ['#'], label: 'Move to trash' },
    ],
  },
  {
    title: 'In the composer',
    items: [{ keys: [';trigger', 'Space'], label: 'Expand a snippet' }],
  },
];
