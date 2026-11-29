import { describe, expect, it } from 'vitest';
import type { GmailMessage } from '@/types/email';
import { UNKNOWN_SENDER } from './limits';
import { toRecord } from './parse';

const gmail = (labelIds: string[], headers: [string, string][]): GmailMessage => ({
  id: 'm1',
  threadId: 't1',
  internalDate: '1700000000000',
  labelIds,
  payload: { headers: headers.map(([name, value]) => ({ name, value })) },
});

describe('toRecord', () => {
  it('reads labels and the sender from metadata only', () => {
    expect(toRecord(gmail(['INBOX', 'UNREAD'], [['From', '"Zoë" <Zoe@Exämple.io>']]))).toMatchObject({
      dateMs: 1700000000000,
      sent: false,
      inInbox: true,
      unread: true,
      newsletter: false,
      senderEmail: 'zoe@exämple.io',
      senderName: 'Zoë',
    });
  });

  it.each([['List-Unsubscribe', '<https://x.io/u>'], ['List-Id', '<news.x.io>']])('flags mail with %s as a newsletter', (name, value) => {
    expect(toRecord(gmail(['INBOX'], [['From', 'a@x.io'], [name, value]]))?.newsletter).toBe(true);
  });

  it('marks sent mail and leaves out drafts and chats', () => {
    expect(toRecord(gmail(['SENT'], [['From', 'me@x.io']]))?.sent).toBe(true);
    expect(toRecord(gmail(['DRAFT'], [['From', 'me@x.io']]))).toBeNull();
    expect(toRecord(gmail(['CHAT'], [['From', 'me@x.io']]))).toBeNull();
  });

  it('groups mail without a usable address under one unknown sender', () => {
    expect(toRecord(gmail(['INBOX'], [['From', 'Mailer Daemon']]))).toMatchObject({
      senderEmail: UNKNOWN_SENDER,
      senderName: UNKNOWN_SENDER,
    });
  });
});
