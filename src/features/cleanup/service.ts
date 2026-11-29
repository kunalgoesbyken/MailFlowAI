import type { LabelChange, ModifyOutcome } from '@/services/mail/types';
import { createProviderCleanupService } from './provider-service';
import type {
  ColdCandidateInput,
  ColdVerdict,
  ScanProgress,
  ScanResult,
  UnsubscribeResult,
} from './types';

type ScanOptions = {
  signal: AbortSignal;
  onProgress: (progress: ScanProgress) => void;
};

export type CleanupService = {
  scanInbox(limit: number, options: ScanOptions): Promise<ScanResult>;
  loadKnownCorrespondents(limit: number, signal?: AbortSignal): Promise<Set<string>>;
  changeLabels(ids: string[], change: LabelChange): Promise<ModifyOutcome>;
  ensureColdLabel(): Promise<string>;
  unsubscribeOneClick(url: string): Promise<UnsubscribeResult>;
  classifyCold(items: ColdCandidateInput[]): Promise<ColdVerdict[]>;
};

export const cleanupService: CleanupService = createProviderCleanupService();
