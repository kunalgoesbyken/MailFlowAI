import { describe, expect, it } from 'vitest';
import type { Email } from '@/types/email';
import { buildReplyCompose } from './reply-compose';
import { expectsReply, toStyleSamples, toThreadPayload } from './thread';

const email = (overrides: Partial<Email> = {}): Email => ({
  id: 'e1',
  threadId: 't1',
  snippet: '',
  subject: 'Plans',
  from: { email: 'ann@x.io', name: 'Ann' },
  to: [{ email: 'me@y.io', name: 'Me' }],
  date: new Date(Date.UTC(2026, 10, 2, 9)),
  body: 'Are you free on Friday?',
  isUnread: true,
  labels: ['INBOX'],
  ...overrides,
});

describe('toThreadPayload', () => {
  it('sends only the display name of each sender, falling back to the address', () => {
    const payload = toThreadPayload([email(), email({ id: 'e2', from: { email: 'bob@x.io' } })], 'me@y.io', 5);
    expect(payload.map((message) => message.from).sort()).toStrictEqual(['Ann', 'bob@x.io']);
  });
});

describe('expectsReply', () => {
  it('expects a reply to a person and not to my own mail or list mail', () => {
    expect(expectsReply(email(), 'me@y.io')).toBe(true);
    expect(expectsReply(email({ from: { email: 'Me@Y.io' } }), 'me@y.io')).toBe(false);
    expect(expectsReply(email({ labels: ['SENT'] }), 'me@y.io')).toBe(false);
    expect(expectsReply(email({ hasListUnsubscribe: true }), 'me@y.io')).toBe(false);
  });
});

describe('toStyleSamples', () => {
  it('leaves out the other person text that MailFlow quotes in its replies', () => {
    const reply = buildReplyCompose(email(), { draft: 'Yes, Friday works for me. See you then.' });
    const [sample] = toStyleSamples([email({ body: reply.body, labels: ['SENT'] })]);
    expect(sample).toBe('Yes, Friday works for me. See you then.');
  });
});

describe('buildReplyCompose', () => {
  it('keeps a localized reply prefix and only adds an ellipsis when the preview is cut', () => {
    const short = buildReplyCompose(email({ subject: 'AW: Plans' }));
    expect(short.subject).toBe('AW: Plans');
    expect(short.body.endsWith('Are you free on Friday?')).toBe(true);

    const long = buildReplyCompose(email({ body: 'é'.repeat(300) }));
    expect(long.body.endsWith(`${'é'.repeat(200)}...`)).toBe(true);
  });
});
