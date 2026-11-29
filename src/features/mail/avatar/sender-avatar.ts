import type { EmailAddress } from '@/types/email';

const HASH_MULTIPLIER = 31;
const HUE_DEGREES = 360;
const SATURATION_PERCENT = 45;
const LIGHTNESS_PERCENT = 30;

const hueOf = (address: string): number => {
  let hash = 0;
  for (const char of address.toLowerCase()) hash = (hash * HASH_MULTIPLIER + (char.codePointAt(0) ?? 0)) % HUE_DEGREES;
  return hash;
};

export const avatarColor = ({ email }: EmailAddress): string =>
  `hsl(${hueOf(email)} ${SATURATION_PERCENT}% ${LIGHTNESS_PERCENT}%)`;

export const avatarInitial = ({ name, email }: EmailAddress): string =>
  (Array.from((name || email).trim())[0] ?? '').toLocaleUpperCase();
