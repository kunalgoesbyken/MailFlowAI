type ErrorDomain = 'auth' | 'token' | 'gmail_api' | 'email_fetch';

type AppErrorOptions = {
  userMessage: string;
  technicalMessage?: string;
  originalError?: unknown;
};

class AppError extends Error {
  readonly domain: ErrorDomain;
  readonly userMessage: string;
  readonly originalError: unknown;

  constructor(domain: ErrorDomain, { userMessage, technicalMessage, originalError }: AppErrorOptions) {
    super(technicalMessage ?? userMessage);
    this.name = 'AppError';
    this.domain = domain;
    this.userMessage = userMessage;
    this.originalError = originalError;
  }
}

export class UserFacingError extends Error {
  name = 'UserFacingError';
}

const SESSION_EXPIRED_MESSAGE = 'Your Google session expired. Use Continue to reconnect.';

export class SessionExpiredError extends UserFacingError {
  name = 'SessionExpiredError';

  constructor() {
    super(SESSION_EXPIRED_MESSAGE);
  }
}

export class HttpError extends Error {
  name = 'HttpError';

  constructor(
    readonly status: number,
    message: string,
    readonly headers?: Record<string, string>,
    readonly details?: Record<string, unknown>
  ) {
    super(message);
  }
}

export class AiError extends Error {
  name = 'AiError';

  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

export class GmailApiError extends Error {
  name = 'GmailApiError';

  constructor(
    message: string,
    readonly status?: number
  ) {
    super(message);
  }
}

export class MessageGoneError extends UserFacingError {
  name = 'MessageGoneError';

  constructor(message = 'That message no longer exists in your mailbox.') {
    super(message);
  }
}

export const isMessageGone = (error: unknown): boolean => error instanceof MessageGoneError;

const errorIn =
  (domain: ErrorDomain) =>
  (options: AppErrorOptions): AppError =>
    new AppError(domain, options);

export const createAuthError = errorIn('auth');
export const createTokenError = errorIn('token');
export const createGmailApiError = errorIn('gmail_api');
export const createEmailFetchError = errorIn('email_fetch');

export const logError = (error: AppError): void => {
  if (error.originalError instanceof SessionExpiredError) return;
  const report = process.env.NODE_ENV === 'development' ? console.warn : console.error;
  report(`[${error.domain}] ${error.userMessage}`, error.originalError ?? error.message);
};
