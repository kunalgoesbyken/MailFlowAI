import { createApiMethods, type ApiMethods } from './api';
import { createLabelMethods, type LabelMethods } from './labels';
import { parseMessage } from './parsers';

export type GmailService = ApiMethods & LabelMethods & { parseMessage: typeof parseMessage };

export const createGmailService = (token: string): GmailService => ({
  ...createApiMethods(token),
  ...createLabelMethods(token),
  parseMessage,
});
