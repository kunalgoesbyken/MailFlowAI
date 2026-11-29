import { HttpError } from '@/lib/http-error';
import { DEFAULT_PROVIDER_ID, isProviderId, type ProviderId } from '@/services/mail/provider-id';
import { verifyGoogleIdentity } from './google';
import type { IdentityVerifier, VerifiedIdentity } from './types';

export const PROVIDER_HEADER = 'x-mailflow-provider';

const VERIFIERS: Record<ProviderId, IdentityVerifier> = { gmail: verifyGoogleIdentity };

const readProvider = (req: Request): ProviderId => {
  const value = req.headers.get(PROVIDER_HEADER);
  if (value === null) return DEFAULT_PROVIDER_ID;
  if (!isProviderId(value)) throw new HttpError(400, 'Unsupported mail provider');
  return value;
};

export const authenticateRequest = (req: Request): Promise<VerifiedIdentity> => VERIFIERS[readProvider(req)](req);
