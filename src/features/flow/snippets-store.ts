import { z } from 'zod';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { accountScopedStorage, rehydrateOnAccountChange, rehydrateOnStorageChange } from '@/features/accounts/scoped-storage';
import { demoScopedKey } from '@/features/demo/is-demo';
import { normalizeTrigger, type Snippet, type SnippetDraft } from './snippets';

const STORAGE_KEY = demoScopedKey('mailflow-snippets');

const storedSnippetsSchema = z.array(z.object({ id: z.string(), trigger: z.string(), body: z.string() }));

type SnippetsState = {
  snippets: Snippet[];
  saveSnippet: (draft: SnippetDraft, editingId: string | null) => void;
  removeSnippet: (id: string) => void;
};

export const useSnippetsStore = create<SnippetsState>()(
  persist(
    (set) => ({
      snippets: [],

      saveSnippet: (draft, editingId) =>
        set((state) => {
          const next: Snippet = {
            id: editingId ?? crypto.randomUUID(),
            trigger: normalizeTrigger(draft.trigger),
            body: draft.body,
          };
          const exists = state.snippets.some((snippet) => snippet.id === next.id);
          return {
            snippets: exists
              ? state.snippets.map((snippet) => (snippet.id === next.id ? next : snippet))
              : [...state.snippets, next],
          };
        }),

      removeSnippet: (id) => set((state) => ({ snippets: state.snippets.filter((snippet) => snippet.id !== id) })),
    }),
    {
      name: STORAGE_KEY,
      storage: accountScopedStorage(STORAGE_KEY),
      partialize: (state) => ({ snippets: state.snippets }),
      merge: (persisted, current) => {
        const parsed = storedSnippetsSchema.safeParse((persisted as { snippets?: unknown } | undefined)?.snippets);
        return { ...current, snippets: parsed.success ? parsed.data : [] };
      },
    }
  )
);

rehydrateOnAccountChange(() => useSnippetsStore.persist.rehydrate());
rehydrateOnStorageChange(STORAGE_KEY, () => useSnippetsStore.persist.rehydrate());
