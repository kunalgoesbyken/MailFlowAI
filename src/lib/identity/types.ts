import type { ProviderId } from '@/services/mail/provider-id';

export type VerifiedIdentity = { subject: string; accessToken: string };

export type AuthenticatedIdentity = VerifiedIdentity & { provider: ProviderId };

export type IdentityVerifier = (req: Request) => Promise<VerifiedIdentity>;
