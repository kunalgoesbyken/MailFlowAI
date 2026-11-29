import { z } from 'zod';

export const SYNC_SCHEMA_VERSION = 1;

const documentSchema = z.object({
  version: z.number().int().positive(),
  account: z.string().min(1),
  updatedAt: z.number().int().nonnegative(),
  sections: z.record(z.string(), z.unknown()),
});

export type SyncDocument = z.infer<typeof documentSchema>;

export type ParsedDocument = { kind: 'ok'; document: SyncDocument } | { kind: 'newer' } | { kind: 'invalid' };

const INVALID: ParsedDocument = { kind: 'invalid' };

export const parseDocument = (text: string): ParsedDocument => {
  try {
    const parsed = documentSchema.safeParse(JSON.parse(text));
    if (!parsed.success) return INVALID;
    return parsed.data.version > SYNC_SCHEMA_VERSION ? { kind: 'newer' } : { kind: 'ok', document: parsed.data };
  } catch {
    return INVALID;
  }
};

export const serializeDocument = (document: SyncDocument): string => JSON.stringify(document);
