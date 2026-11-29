import { describe, expect, it } from 'vitest';
import { GMAIL_API_BASE } from '@/services/gmail/types';
import { toBase64Url } from '@/services/gmail/base64';
import { createDemoFetch, createDemoMailbox } from './mailbox';

const API = `${GMAIL_API_BASE}/users/me`;

const setup = () => {
  const demoFetch = createDemoFetch(createDemoMailbox());
  const call = async (path: string, body?: unknown) => {
    const response = await demoFetch(`${API}/${path}`, body === undefined ? undefined : { method: 'POST', body: JSON.stringify(body) });
    return { status: response.status, data: response.status === 204 ? null : await response.json() };
  };
  return call;
};

describe('demo mailbox', () => {
  it('pages through the inbox with offset tokens', async () => {
    const call = setup();
    const first = await call('messages?labelIds=INBOX&maxResults=2');
    expect(first.data.messages).toHaveLength(2);
    const second = await call(`messages?labelIds=INBOX&maxResults=2&pageToken=${first.data.nextPageToken}`);
    expect(second.data.messages[0].id).not.toBe(first.data.messages[0].id);
    expect((await call('messages?pageToken=abc')).status).toBe(400);
  });

  it('stores a sent message in the Sent folder with a decoded subject', async () => {
    const call = setup();
    const raw = toBase64Url(`To: a@example.com\r\nSubject: =?utf-8?B?${toBase64Url('Grüße')}?=\r\n\r\nHallo`);
    const sent = await call('messages/send', { raw });
    const stored = await call(`messages/${sent.data.id}`);
    expect(stored.data.labelIds).toEqual(['SENT']);
    expect(stored.data.payload.headers).toContainEqual({ name: 'Subject', value: 'Grüße' });
  });

  it('changes labels and rejects unknown ones', async () => {
    const call = setup();
    const [{ id }] = (await call('messages?labelIds=INBOX&maxResults=1')).data.messages;
    expect((await call(`messages/${id}/modify`, { removeLabelIds: ['INBOX'] })).data.labelIds).not.toContain('INBOX');
    expect((await call(`messages/${id}/modify`, { addLabelIds: ['Label_missing'] })).status).toBe(400);
    expect((await call('messages/batchModify', { ids: [id], addLabelIds: ['STARRED'] })).status).toBe(204);
    expect((await call(`messages/${id}?format=minimal`)).data.labelIds).toContain('STARRED');
  });

  it('returns 404 for unknown messages and threads', async () => {
    const call = setup();
    expect((await call('messages/nope')).status).toBe(404);
    expect((await call('threads/nope')).status).toBe(404);
  });
});
