import { useAppStore } from '@/store';
import { withEmailsNewestFirst } from '@/store/folder-pages';
import { FOLDERS, type Email, type Folder } from '@/types/email';

export type ListName = Folder | 'results';

export const ALL_LISTS: readonly ListName[] = [...FOLDERS, 'results'];

type ListRef = {
  read: () => Email[];
  write: (list: Email[]) => void;
};

export type Hidden = { ref: ListRef; emails: Email[] };

const RESULTS: ListRef = {
  read: () => useAppStore.getState().search.results,
  write: (results) => useAppStore.setState((state) => ({ search: { ...state.search, results } })),
};

const MATCHES: ListRef = {
  read: () => useAppStore.getState().queryMatches.emails,
  write: (emails) => useAppStore.setState((state) => ({ queryMatches: { ...state.queryMatches, emails } })),
};

const folderRef = (folder: Folder): ListRef => ({
  read: () => useAppStore.getState().emails[folder],
  write: (list) => useAppStore.getState().setEmails(folder, list),
});

const refsOf = (name: ListName): ListRef[] => {
  if (name === 'results') return [RESULTS];
  return useAppStore.getState().queryMatches.folder === name ? [folderRef(name), MATCHES] : [folderRef(name)];
};

export const refsFor = (names: readonly ListName[]): ListRef[] => names.flatMap(refsOf);

export const hideFrom = (refs: ListRef[], ids: ReadonlySet<string>): { hidden: Hidden[]; restore: (stayHidden: ReadonlySet<string>) => void } => {
  const hidden: Hidden[] = [];
  const restores: ((stayHidden: ReadonlySet<string>) => void)[] = [];

  for (const ref of refs) {
    const before = ref.read();
    const after = before.filter((email) => !ids.has(email.id));
    if (after.length === before.length) continue;
    ref.write(after);
    hidden.push({ ref, emails: before.filter((email) => ids.has(email.id)) });
    restores.push((stayHidden) => {
      if (ref.read() === after) ref.write(before.filter((email) => !stayHidden.has(email.id)));
    });
  }

  return { hidden, restore: (stayHidden) => restores.forEach((restore) => restore(stayHidden)) };
};

export const reveal = (hidden: Hidden[]): (() => void) => {
  const added = hidden.map(({ ref, emails }) => {
    const present = new Set(ref.read().map((email) => email.id));
    const missing = emails.filter((email) => !present.has(email.id));
    if (missing.length > 0) ref.write(withEmailsNewestFirst(ref.read(), missing));
    return { ref, ids: new Set(missing.map((email) => email.id)) };
  });

  return () => {
    for (const { ref, ids } of added) {
      if (ids.size > 0) ref.write(ref.read().filter((email) => !ids.has(email.id)));
    }
  };
};
