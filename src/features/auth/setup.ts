import { z } from 'zod';

export const SETUP_PATH = '/api/setup';

export const SETUP_KEYS = ['googleClientId', 'googleClientSecret', 'groqApiKey'] as const;

export type SetupKey = (typeof SETUP_KEYS)[number];

export type SetupStatus = Record<SetupKey, boolean>;

export type SetupVar = {
  key: SetupKey;
  env: string;
  purpose: string;
  blocksSignIn: boolean;
  buildTime: boolean;
};

export const SETUP_VARS: Record<SetupKey, SetupVar> = {
  googleClientId: {
    key: 'googleClientId',
    env: 'NEXT_PUBLIC_GMAIL_CLIENT_ID',
    purpose: 'Your Google OAuth client ID, used to sign in.',
    blocksSignIn: true,
    buildTime: true,
  },
  googleClientSecret: {
    key: 'googleClientSecret',
    env: 'GMAIL_CLIENT_SECRET',
    purpose: 'Your Google OAuth client secret, used to finish signing in.',
    blocksSignIn: true,
    buildTime: false,
  },
  groqApiKey: {
    key: 'groqApiKey',
    env: 'GROQ_API_KEY',
    purpose: 'A free Groq key, used by every AI feature.',
    blocksSignIn: false,
    buildTime: false,
  },
};

export const setupStatusSchema = z.object({
  googleClientId: z.boolean(),
  googleClientSecret: z.boolean(),
  groqApiKey: z.boolean(),
}) satisfies z.ZodType<SetupStatus>;

export const varsFor = (missing: ReadonlySet<SetupKey>): SetupVar[] => SETUP_KEYS.filter((key) => missing.has(key)).map((key) => SETUP_VARS[key]);
