import type { EmailAddress } from '@/types/email';
import { foldText } from '@/lib/text-fold';

export type AddressPattern = { kind: 'address' | 'domain' | 'name'; value: string };

const AT = '@';
const DOT = '.';

const hasWhitespace = (value: string): boolean => [...value].some((char) => char.trim() === '');

export const addressPattern = (raw: string): AddressPattern => {
  const value = foldText(raw.trim());
  if (value.startsWith(AT)) return { kind: 'domain', value: value.slice(AT.length) };
  if (value.includes(AT)) return { kind: 'address', value };
  if (value.includes(DOT) && !hasWhitespace(value)) return { kind: 'domain', value };
  return { kind: 'name', value };
};

const domainOf = (address: string): string => address.slice(address.lastIndexOf(AT) + AT.length);

const inDomain = (domain: string, wanted: string): boolean => domain === wanted || domain.endsWith(`${DOT}${wanted}`);

export const addressMatches = (pattern: AddressPattern, { name, email }: EmailAddress): boolean => {
  if (!pattern.value) return false;
  const address = foldText(email.trim());
  switch (pattern.kind) {
    case 'address':
      return address === pattern.value;
    case 'domain':
      return address.includes(AT) && inDomain(domainOf(address), pattern.value);
    case 'name':
      return foldText(name ?? '').includes(pattern.value);
  }
};
