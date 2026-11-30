import { SECTIONS, type RestoreMode } from './sections';

export type Snapshot = { sections: Record<string, unknown>; hash: string };

const HASH_ALGORITHM = 'SHA-256';
const HEX_RADIX = 16;
const HEX_WIDTH = 2;

const digest = async (text: string): Promise<string> => {
  const bytes = await crypto.subtle.digest(HASH_ALGORITHM, new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(HEX_RADIX).padStart(HEX_WIDTH, '0')).join('');
};

export const takeSnapshot = async (account: string): Promise<Snapshot> => {
  const entries = await Promise.all(SECTIONS.map(async (section) => [section.key, await section.read(account)] as const));
  const sections = Object.fromEntries(entries);
  return { sections, hash: await digest(JSON.stringify(sections)) };
};

export const isEmptySnapshot = ({ sections }: Snapshot): boolean => SECTIONS.every((section) => section.isEmpty(sections[section.key]));

export const restoreSections = async (account: string, incoming: Record<string, unknown>, mode: RestoreMode): Promise<void> => {
  for (const section of SECTIONS) {
    if (section.key in incoming) await section.restore(account, incoming[section.key], mode);
  }
};
