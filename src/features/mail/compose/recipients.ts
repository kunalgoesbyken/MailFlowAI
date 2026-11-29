import { parseAddressList, type ParsedAddress } from '@/services/gmail/address';

const JOINER = ', ';
const AT = '@';
const DOT = '.';
const WHITESPACE = /\s/u;
const QUOTED_CHARS = /["\\]/g;

const isDomain = (domain: string): boolean =>
  domain.split(DOT).length > 1 && domain.split(DOT).every((label) => label.length > 0);

const isEmailAddress = (address: string): boolean => {
  const at = address.indexOf(AT);
  if (at <= 0 || at !== address.lastIndexOf(AT) || WHITESPACE.test(address)) return false;
  return isDomain(address.slice(at + 1));
};

const quoteName = (name: string): string => `"${name.replace(QUOTED_CHARS, '\\$&')}"`;

const formatRecipient = ({ name, email }: ParsedAddress): string => (name ? `${quoteName(name)} <${email}>` : email);

const uniqueRecipients = (recipients: ParsedAddress[]): ParsedAddress[] => {
  const seen = new Set<string>();
  return recipients.filter(({ email }) => {
    const key = email.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

export const hasRecipient = (value: string): boolean => parseAddressList(value).length > 0;

export const isValidRecipientList = (value: string): boolean =>
  parseAddressList(value).every(({ email }) => isEmailAddress(email));

export const normalizeRecipients = (value: string): string =>
  uniqueRecipients(parseAddressList(value)).map(formatRecipient).join(JOINER);
