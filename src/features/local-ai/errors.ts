import { UserFacingError } from '@/lib/errors';

export const LOCAL_AI_ERROR = {
  unsupported: 'unsupported',
  needsDownload: 'needs-download',
  downloading: 'downloading',
  downloadFailed: 'download-failed',
  tooLarge: 'too-large',
  badOutput: 'bad-output',
  failed: 'failed',
} as const;

export type LocalAiErrorCode = (typeof LOCAL_AI_ERROR)[keyof typeof LOCAL_AI_ERROR];

export const UNSUPPORTED_MESSAGE = 'AI features need Chrome on a computer with on-device AI';

const MESSAGES: Record<LocalAiErrorCode, string> = {
  [LOCAL_AI_ERROR.unsupported]: `${UNSUPPORTED_MESSAGE}.`,
  [LOCAL_AI_ERROR.needsDownload]: 'Set up on-device AI first. It is a one-time download.',
  [LOCAL_AI_ERROR.downloading]: 'On-device AI is still downloading. Try again when it finishes.',
  [LOCAL_AI_ERROR.downloadFailed]: 'The on-device AI download failed. Check your connection and try again.',
  [LOCAL_AI_ERROR.tooLarge]: 'That is too much text for on-device AI. Try a smaller part.',
  [LOCAL_AI_ERROR.badOutput]: 'On-device AI gave an answer MailFlow cannot read. Try again.',
  [LOCAL_AI_ERROR.failed]: 'On-device AI failed. Try again.',
};

export class LocalAiError extends UserFacingError {
  name = 'LocalAiError';

  constructor(readonly code: LocalAiErrorCode) {
    super(MESSAGES[code]);
  }
}

export const isLocalAiError = (error: unknown, code?: LocalAiErrorCode): error is LocalAiError =>
  error instanceof LocalAiError && (code === undefined || error.code === code);

const SETUP_CODES: readonly LocalAiErrorCode[] = [LOCAL_AI_ERROR.unsupported, LOCAL_AI_ERROR.needsDownload, LOCAL_AI_ERROR.downloading];

export const isSetupError = (error: unknown): error is LocalAiError => error instanceof LocalAiError && SETUP_CODES.includes(error.code);

const ABORT_NAME = 'AbortError';
const QUOTA_NAME = 'QuotaExceededError';
const NETWORK_NAME = 'NetworkError';

const hasName = (error: unknown, name: string): boolean => error instanceof Error && error.name === name;

export const isAbort = (error: unknown): boolean => hasName(error, ABORT_NAME);

export const isQuotaExceeded = (error: unknown): boolean => hasName(error, QUOTA_NAME);

export const isNetworkFailure = (error: unknown): boolean => hasName(error, NETWORK_NAME);

export const toLocalAiError = (error: unknown): unknown => {
  if (error instanceof LocalAiError || isAbort(error)) return error;
  if (isQuotaExceeded(error)) return new LocalAiError(LOCAL_AI_ERROR.tooLarge);
  if (isNetworkFailure(error)) return new LocalAiError(LOCAL_AI_ERROR.downloadFailed);
  return new LocalAiError(LOCAL_AI_ERROR.failed);
};
