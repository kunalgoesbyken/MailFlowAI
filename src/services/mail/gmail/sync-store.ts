import type { GmailMessage } from '@/types/email';
import { base64UrlDecode, toBase64Url } from '@/lib/base64';
import type { GmailService } from '@/services/gmail';
import { base64Lines } from '@/services/gmail/mime';
import { headerValue } from '@/services/gmail/headers';
import { SYNC_LABEL } from '../label-name';
import type { SyncStore } from '../ports';

const SYNC_SUBJECT = 'MailFlowAI settings backup. Safe to leave alone.';
const MAX_COPIES = 10;
const CRLF = '\r\n';
const RELAY_HEADER = 'Received';

const isOwnCopy = (message: GmailMessage): boolean =>
  headerValue(message, 'Subject') === SYNC_SUBJECT && headerValue(message, RELAY_HEADER) === undefined;

const rawDocument = (text: string): string =>
  toBase64Url(
    [
      `Subject: ${SYNC_SUBJECT}`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=utf-8',
      'Content-Transfer-Encoding: base64',
      '',
      base64Lines(new TextEncoder().encode(text)).join(''),
    ].join(CRLF)
  );

export const createGmailSyncStore = (gmail: GmailService): SyncStore => {
  const readText = async ({ id, payload }: GmailMessage): Promise<string> => {
    const body = payload?.body;
    if (body?.data) return base64UrlDecode(body.data);
    if (!body?.attachmentId) return '';
    return new TextDecoder().decode(await gmail.getAttachment(id, body.attachmentId));
  };

  return {
    async list() {
      const label = await gmail.findLabel(SYNC_LABEL);
      if (!label) return [];
      const { messages = [] } = await gmail.listMessages([label.id], MAX_COPIES);
      const copies = await Promise.all(messages.map(({ id }) => gmail.getMessage(id)));
      return Promise.all(copies.filter(isOwnCopy).map(async (message) => ({ id: message.id, text: await readText(message) })));
    },

    async insert(text) {
      const labelId = await gmail.ensureLabel(SYNC_LABEL, 'hidden');
      return (await gmail.insertMessage(rawDocument(text), [labelId])).id;
    },

    async trash(ids) {
      await Promise.all(ids.map((id) => gmail.trashMessage(id)));
    },
  };
};
