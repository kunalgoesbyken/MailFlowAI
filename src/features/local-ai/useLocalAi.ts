import { useEffect } from 'react';
import { acknowledgeLocalAiReady, downloadLocalAi, openLocalAiSetup, refreshLocalAi, useLocalAiStore } from './store';

export const useLocalAi = () => {
  const state = useLocalAiStore();

  useEffect(() => {
    if (useLocalAiStore.getState().status === 'checking') void refreshLocalAi();
  }, []);

  return { ...state, isReady: state.status === 'ready', refresh: refreshLocalAi, download: downloadLocalAi, openSetup: openLocalAiSetup, acknowledgeReady: acknowledgeLocalAiReady };
};
