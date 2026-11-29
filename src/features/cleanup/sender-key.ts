const SUBADDRESS_SEPARATOR = '+';
const NON_HOST_CHARS = ['/', '\\', '?', '#', '@', ':', '[', ']', ' '];

const asciiDomain = (domain: string): string => {
  const lower = domain.normalize('NFC').toLowerCase();
  if (!lower || NON_HOST_CHARS.some((char) => lower.includes(char))) return lower;
  try {
    return new URL(`http://${lower}`).hostname;
  } catch {
    return lower;
  }
};

export const senderKey = (email: string): string => {
  const at = email.lastIndexOf('@');
  if (at < 1) return email.normalize('NFC').toLowerCase();
  const local = email.slice(0, at).normalize('NFC').toLowerCase();
  const tag = local.indexOf(SUBADDRESS_SEPARATOR);
  const mailbox = tag > 0 ? local.slice(0, tag) : local;
  return `${mailbox}@${asciiDomain(email.slice(at + 1))}`;
};
