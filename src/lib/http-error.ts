import type { HttpError } from './errors';

export { HttpError } from './errors';

export const toErrorResponse = (error: HttpError): Response =>
  Response.json({ ...error.details, error: error.message }, { status: error.status, headers: error.headers });
