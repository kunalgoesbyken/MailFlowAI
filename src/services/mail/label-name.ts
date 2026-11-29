export const sameLabelName = (a: string, b: string): boolean => a.localeCompare(b, undefined, { sensitivity: 'accent' }) === 0;

export const SYNC_LABEL = 'MailFlow/Sync';

export const isSyncLabelName = (name: string): boolean => sameLabelName(name, SYNC_LABEL);
