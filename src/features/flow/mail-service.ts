import { createGmailService, type GmailService } from '@/services/gmail';
import { createMailProvider } from '@/services/mail/registry';
import type { MailProvider } from '@/services/mail/ports';
import { getValidAccessToken } from '@/services/auth';
import { getProviderId } from './account';

export const getMailService = async (): Promise<GmailService> => createGmailService(await getValidAccessToken());

export const getMailProvider = async (): Promise<MailProvider> =>
  createMailProvider(getProviderId(), await getValidAccessToken());
