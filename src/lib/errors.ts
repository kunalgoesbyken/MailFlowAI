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

const errorIn =
  (domain: ErrorDomain) =>
  (options: AppErrorOptions): AppError =>
    new AppError(domain, options);

export const createAuthError = errorIn('auth');
export const createTokenError = errorIn('token');
export const createGmailApiError = errorIn('gmail_api');
export const createEmailFetchError = errorIn('email_fetch');

export const logError = (error: AppError): void => {
  const report = process.env.NODE_ENV === 'development' ? console.warn : console.error;
  report(`[${error.domain}] ${error.userMessage}`, error.originalError ?? error.message);
};
