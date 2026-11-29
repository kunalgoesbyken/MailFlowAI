export type VerifiedIdentity = { subject: string; accessToken: string };

export type IdentityVerifier = (req: Request) => Promise<VerifiedIdentity>;
