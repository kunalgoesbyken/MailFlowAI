import { compileGmail } from '@/services/mail/gmail/search';
import type { SearchCompilation } from '@/services/mail/search/compilation';
import type { SearchFilters } from '@/services/mail/search/filters';
import type { ProviderId } from '@/services/mail/provider-id';

type NativeCompiler = (filters: SearchFilters) => SearchCompilation<string>;

const NATIVE_COMPILERS: Partial<Record<ProviderId, NativeCompiler>> = { gmail: compileGmail };

export const nativeQueryOf = (provider: ProviderId, filters: SearchFilters): string | null =>
  NATIVE_COMPILERS[provider]?.(filters).query ?? null;
