import { describe, expect, it } from 'vitest';
import type { Email, FolderPage } from '@/types/email';
import { appendPage, mergeFirstPage } from './folder-pages';

const email = (id: string, minute: number): Email => ({
  id,
  threadId: `t-${id}`,
  snippet: '',
  subject: id,
  from: { email: 'a@example.com' },
  to: [],
  date: new Date(Date.UTC(2026, 10, 27, 12, minute)),
  body: '',
  isUnread: false,
  labels: ['INBOX'],
});

const page = (emails: Email[], nextPageToken: string | null): FolderPage => ({ emails, nextPageToken });

const ids = (result: FolderPage): string[] => result.emails.map((item) => item.id);

describe('mergeFirstPage', () => {
  const loaded = page([email('m4', 40), email('m3', 30), email('m2', 20), email('m1', 10)], 'cursor-after-m1');

  it('keeps the older pages the user already loaded and their cursor', () => {
    const fresh = page([email('m5', 50), email('m4', 40)], 'cursor-after-m4');
    const merged = mergeFirstPage(loaded, fresh);
    expect(ids(merged)).toEqual(['m5', 'm4', 'm3', 'm2', 'm1']);
    expect(merged.nextPageToken).toBe('cursor-after-m1');
  });

  it('drops messages that left the first page range', () => {
    const fresh = page([email('m5', 50), email('m3', 30)], 'cursor-after-m3');
    expect(ids(mergeFirstPage(loaded, fresh))).toEqual(['m5', 'm3', 'm2', 'm1']);
  });

  it('uses the fresh page alone when nothing older was loaded', () => {
    const onlyFirst = page([email('m2', 20), email('m1', 10)], 'cursor-after-m1');
    const fresh = page([email('m3', 30), email('m2', 20), email('m1', 10)], 'cursor-after-m1-new');
    expect(mergeFirstPage(onlyFirst, fresh)).toStrictEqual(fresh);
  });

  it('keeps a message pushed off the first page by new mail, with the cursor after it', () => {
    const onlyFirst = page([email('m2', 20), email('m1', 10)], 'cursor-after-m1');
    const fresh = page([email('m3', 30), email('m2', 20)], 'cursor-after-m2');
    expect(mergeFirstPage(onlyFirst, fresh)).toStrictEqual(
      page([email('m3', 30), email('m2', 20), email('m1', 10)], 'cursor-after-m1')
    );
  });

  it('uses the fresh page alone when it is the whole folder', () => {
    const fresh = page([email('m5', 50)], null);
    expect(mergeFirstPage(loaded, fresh)).toStrictEqual(fresh);
  });

  it('keeps an older message with the same time as the oldest fresh one', () => {
    const fresh = page([email('m5', 50), email('m4', 30)], 'cursor-after-m4');
    expect(ids(mergeFirstPage(loaded, fresh))).toEqual(['m5', 'm4', 'm3', 'm2', 'm1']);
  });
});

describe('appendPage', () => {
  it('appends the next page, skips duplicates and moves the cursor', () => {
    const loaded = page([email('m3', 30), email('m2', 20)], 'cursor-after-m2');
    const next = page([email('m2', 20), email('m1', 10)], null);
    expect(appendPage(loaded, next)).toStrictEqual(page([email('m3', 30), email('m2', 20), email('m1', 10)], null));
  });
});
