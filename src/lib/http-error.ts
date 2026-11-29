export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly headers?: Record<string, string>,
    readonly details?: Record<string, unknown>
  ) {
    super(message);
  }
}

export const toErrorResponse = (error: HttpError): Response =>
  Response.json({ ...error.details, error: error.message }, { status: error.status, headers: error.headers });
