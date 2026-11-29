import { createTokenError, logError } from './errors';
import { local, session } from './safe-storage';

export type TokenType = 'access' | 'refresh';

type StoredField = TokenType | 'timestamp';

const STORAGE_KEYS: Record<StoredField, string> = {
  access: 'gmail_access_token',
  refresh: 'gmail_refresh_token',
  timestamp: 'gmail_token_timestamp',
};

const LEGACY_STORAGE_KEYS: Record<StoredField, string> = {
  access: 'access_token',
  refresh: 'refresh_token',
  timestamp: 'token_timestamp',
};

const FIELDS = Object.keys(STORAGE_KEYS) as StoredField[];

const write = (field: StoredField, value: string): void => {
  if (!session.set(STORAGE_KEYS[field], value)) {
    logError(createTokenError({ userMessage: `Failed to store the ${field} token.` }));
  }
};

const read = (field: StoredField): string | null => session.get(STORAGE_KEYS[field]);

export const storeToken = (type: TokenType, value: string): void => write(type, value);

export const getToken = (type: TokenType): string | null => read(type);

export const setTimestamp = (timestamp: number): void => write('timestamp', String(timestamp));

export const getTimestamp = (): number | null => {
  const value = read('timestamp');
  return value ? Number.parseInt(value, 10) : null;
};

export const clearAllTokens = (): void => FIELDS.forEach((field) => session.remove(STORAGE_KEYS[field]));

const migrateLegacyTokens = (): void => {
  for (const field of FIELDS) {
    const value = local.get(LEGACY_STORAGE_KEYS[field]);
    if (value === null) continue;
    if (value) session.set(STORAGE_KEYS[field], value);
    local.remove(LEGACY_STORAGE_KEYS[field]);
  }
};

migrateLegacyTokens();
