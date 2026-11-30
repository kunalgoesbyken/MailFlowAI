import { isDemoMode } from '@/features/demo/is-demo';
import { useLocalAiStore, type LocalAiStatus } from './store';

export type AiBackend = 'server' | 'local';

const isLocalUnavailable = (status: LocalAiStatus): boolean => status !== 'ready' && status !== 'checking';

export const usesServer = (status: LocalAiStatus, serverFallback: boolean): boolean =>
  isDemoMode() || (serverFallback && isLocalUnavailable(status));

export const resolveBackend = (serverFallback = false): AiBackend =>
  usesServer(useLocalAiStore.getState().status, serverFallback) ? 'server' : 'local';
