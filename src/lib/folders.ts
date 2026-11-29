import type { Folder, ViewType } from '@/types/email';

export const FOLDERS: readonly Folder[] = ['inbox', 'sent'];

export const isFolder = (view: ViewType): view is Folder => view === 'inbox' || view === 'sent';
