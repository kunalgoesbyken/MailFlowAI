export const HTTP_STATUS = {
  notFound: 404,
  conflict: 409,
} as const;

export class GmailApiError extends Error {
  constructor(
    message: string,
    readonly status?: number
  ) {
    super(message);
    this.name = 'GmailApiError';
  }
}

const responseError = async (action: string, res: Response): Promise<GmailApiError> => {
  const detail = await res.text().catch(() => '');
  return new GmailApiError(`Failed to ${action}: ${detail || res.statusText || res.status}`, res.status);
};

export const ensureOk = async (action: string, res: Response): Promise<Response> => {
  if (!res.ok) throw await responseError(action, res);
  return res;
};

export const isNotFound = (error: unknown): boolean =>
  error instanceof GmailApiError && error.status === HTTP_STATUS.notFound;
