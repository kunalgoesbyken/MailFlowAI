import { FOLDERS, type Email } from '@/types/email';
import type { AppState } from './types';

export const allLoadedEmails = ({ emails, search, queryMatches, activeThread }: AppState): Email[] => [
  ...FOLDERS.flatMap((folder) => emails[folder]),
  ...search.results,
  ...queryMatches.emails,
  ...(activeThread ?? []),
];
