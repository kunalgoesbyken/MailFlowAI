import { createGmailService, type GmailService } from '@/services/gmail';
import { getValidAccessToken } from '@/services/auth';

export const getMailService = async (): Promise<GmailService> => createGmailService(await getValidAccessToken());
