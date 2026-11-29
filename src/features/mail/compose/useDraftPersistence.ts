import { useEffect, useRef } from 'react';
import { useAppStore } from '@/store';
import type { ComposeDraft } from '@/store/types';
import { discardSavedDraft, saveDraft, type DraftContent } from './drafts';
import { hasText } from './form-values';

type DraftPersistence = {
  persist: (content: DraftContent) => void;
  settle: () => void;
};

export function useDraftPersistence(
  draft: ComposeDraft,
  isDirty: boolean,
  currentContent: () => DraftContent
): DraftPersistence {
  const settled = useRef(false);
  const latest = useRef({ draft, isDirty, currentContent });
  latest.current = { draft, isDirty, currentContent };

  const persist = (content: DraftContent): void => {
    if (hasText(content)) void saveDraft(draft.draftKey, content);
    else void discardSavedDraft(draft.draftKey);
  };

  useEffect(
    () => () => {
      const { draft: closing, isDirty: dirty, currentContent: read } = latest.current;
      const unsaved = dirty || closing.isAIComposed;
      if (settled.current || !unsaved || !useAppStore.getState().isAuthenticated) return;
      const content = read();
      if (hasText(content)) void saveDraft(closing.draftKey, content);
      else void discardSavedDraft(closing.draftKey);
    },
    []
  );

  return { persist, settle: () => { settled.current = true; } };
}
