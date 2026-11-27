import { createGmailCleanupService } from './gmail-service';
import type {
  ChangeOutcome,
  ColdCandidateInput,
  ColdVerdict,
  LabelChange,
  ScanProgress,
  ScanResult,
  UnsubscribeResult,
} from './types';

export type ScanOptions = {
  signal: AbortSignal;
  onProgress: (progress: ScanProgress) => void;
};

export type CleanupService = {
  scanInbox(limit: number, options: ScanOptions): Promise<ScanResult>;
  loadKnownCorrespondents(limit: number, signal: AbortSignal): Promise<Set<string>>;
  changeLabels(ids: string[], change: LabelChange): Promise<ChangeOutcome>;
  ensureColdLabel(): Promise<string>;
  unsubscribeOneClick(url: string): Promise<UnsubscribeResult>;
  classifyCold(items: ColdCandidateInput[]): Promise<ColdVerdict[]>;
};

let factory: () => CleanupService = createGmailCleanupService;

export const setCleanupServiceFactory = (next: () => CleanupService): void => {
  factory = next;
};

export const getCleanupService = (): CleanupService => factory();
