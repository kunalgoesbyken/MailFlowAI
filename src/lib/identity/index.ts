import { HttpError } from '@/lib/http-error';
import { DEFAULT_PROVIDER_ID, isProviderId, type ProviderId } from '@/services/mail/provider-id';
import { verifyGoogleIdentity } from './google';
import { PROVIDER_HEADER } from './provider-header';
import type { AuthenticatedIdentity, IdentityVerifier } from './types';

const VERIFIERS: Record<ProviderId, IdentityVerifier> = { gmail: verifyGoogleIdentity };

const readProvider = (req: Request): ProviderId => {
  const value = req.headers.get(PROVIDER_HEADER);
  if (value === null) return DEFAULT_PROVIDER_ID;
  if (!isProviderId(value)) throw new HttpError(400, 'Unsupported mail provider');
  return value;
};

export const authenticateRequest = async (req: Request): Promise<AuthenticatedIdentity> => {
  const provider = readProvider(req);
  return { ...(await VERIFIERS[provider](req)), provider };
};
