import { createTokenError, logError } from './errors';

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

const guarded = <T>(action: string, run: () => T, fallback: T): T => {
  try {
    return run();
  } catch (error) {
    logError(createTokenError({ userMessage: `Failed to ${action}.`, originalError: error instanceof Error ? error : undefined }));
    return fallback;
  }
};

const write = (field: StoredField, value: string): void =>
  guarded(`store the ${field} token`, () => sessionStorage.setItem(STORAGE_KEYS[field], value), undefined);

const read = (field: StoredField): string | null =>
  guarded(`read the ${field} token`, () => sessionStorage.getItem(STORAGE_KEYS[field]), null);

export const storeToken = (type: TokenType, value: string): void => write(type, value);

export const getToken = (type: TokenType): string | null => read(type);

export const setTimestamp = (timestamp: number): void => write('timestamp', String(timestamp));

export const getTimestamp = (): number | null => {
  const value = read('timestamp');
  return value ? Number.parseInt(value, 10) : null;
};

export const clearAllTokens = (): void =>
  guarded('clear tokens', () => FIELDS.forEach((field) => sessionStorage.removeItem(STORAGE_KEYS[field])), undefined);

const migrateLegacyTokens = (): void =>
  guarded(
    'migrate tokens',
    () => {
      for (const field of FIELDS) {
        const value = localStorage.getItem(LEGACY_STORAGE_KEYS[field]);
        if (value === null) continue;
        if (value) sessionStorage.setItem(STORAGE_KEYS[field], value);
        localStorage.removeItem(LEGACY_STORAGE_KEYS[field]);
      }
    },
    undefined
  );

if (typeof window !== 'undefined') migrateLegacyTokens();
