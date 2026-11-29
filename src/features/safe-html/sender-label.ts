import type { EmailAddress } from '@/types/email';

const ADDRESS_MARK = '@';

const looksLikeAnAddress = (name: string): boolean => name.normalize('NFKC').includes(ADDRESS_MARK);

export const senderLabel = ({ name, email }: EmailAddress): string =>
  name && !looksLikeAnAddress(name) ? name : email;
