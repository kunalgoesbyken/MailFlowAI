export const DEMO_PROFILE_IDS = ['gmail', 'imap'] as const;

export type DemoProfileId = (typeof DEMO_PROFILE_IDS)[number];

export const DEFAULT_DEMO_PROFILE_ID: DemoProfileId = 'gmail';

export const isDemoProfileId = (value: string | null): value is DemoProfileId =>
  (DEMO_PROFILE_IDS as readonly (string | null)[]).includes(value);
