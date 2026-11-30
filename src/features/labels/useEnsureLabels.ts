import { useEffect } from 'react';
import { useLabelsStore } from './store';

export const useEnsureLabels = (): void => {
  const load = useLabelsStore((state) => state.load);

  useEffect(() => {
    if (useLabelsStore.getState().status === 'idle') void load();
  }, [load]);
};
