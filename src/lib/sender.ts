import type { EmailAddress } from '@/types/email';

const ADDRESS_MARK = '@';

const looksLikeAnAddress = (name: string): boolean => name.normalize('NFKC').includes(ADDRESS_MARK);

export const senderLabel = ({ name, email }: EmailAddress): string =>
  name && !looksLikeAnAddress(name) ? name : email;

export const senderWithAddress = (sender: EmailAddress): string => {
  const label = senderLabel(sender);
  return label === sender.email ? label : `${label} <${sender.email}>`;
};

export const senderInitial = (sender: EmailAddress): string =>
  (Array.from(senderLabel(sender).trim())[0] ?? '').toLocaleUpperCase();
