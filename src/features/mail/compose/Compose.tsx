import { useAppStore } from '@/store';
import { ComposeWindow } from './ComposeWindow';

export function Compose() {
  const draft = useAppStore((state) => state.compose);
  return draft ? <ComposeWindow key={draft.draftKey} draft={draft} /> : null;
}
