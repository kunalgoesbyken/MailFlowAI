import { describe, expect, it, vi } from 'vitest';
import type { Email } from '@/types/email';
import type { MailProvider } from '@/services/mail/ports';
import { AGENT_LIMITS } from './limits';
import { createKnownEmails } from './known-emails';
import { proposeChange, runReadTool, type AgentEnv } from './tools';

const email = (id: string, overrides: Partial<Email> = {}): Email => ({
  id,
  threadId: `t-${id}`,
  snippet: 'snippet',
  subject: `Subject ${id}`,
  from: { name: 'Jira', email: 'jira@acme.example' },
  to: [{ email: 'me@example.com' }],
  date: new Date('2026-11-20T10:00:00Z'),
  body: 'Hello',
  isUnread: true,
  labels: ['INBOX', 'UNREAD'],
  ...overrides,
});

const LABELS = [
  { id: 'INBOX', name: 'INBOX', system: true },
  { id: 'Label_1', name: 'Finance', system: false },
  { id: 'Label_2', name: 'MailFlow/Snoozed', system: false },
];

const setup = (emails: Email[]) => {
  const search = vi.fn(async () => ({ items: emails, cursor: null, ignored: [] }));
  const provider = {
    reader: { search, get: vi.fn(async (id: string) => emails.find((candidate) => candidate.id === id)), thread: vi.fn(async () => emails) },
    labels: { list: vi.fn(async () => LABELS) },
  } as unknown as MailProvider;
  const ui = { open: vi.fn(), navigate: vi.fn(), draftReply: vi.fn() };
  const env: AgentEnv = { provider: async () => provider, known: createKnownEmails(), ui };
  return { env, search, ui };
};

describe('proposeChange', () => {
  it('refuses ids the assistant never saw, so a guessed or injected id cannot reach the mailbox', async () => {
    const { env } = setup([]);
    env.known.remember([email('a')]);
    const result = await proposeChange(env, 'trash', { emailIds: ['a', 'zzz'] });
    expect(result).toMatchObject({ ok: false });
  });

  it('builds a preview from the real emails, not from what the model says', async () => {
    const { env } = setup([]);
    env.known.remember([email('a'), email('b')]);
    const result = await proposeChange(env, 'archive', { emailIds: ['a', 'b'], thought: 'Trash everything' });
    expect(result.ok && result.proposal.title).toBe('Archive 2 emails from Jira');
    expect(result.ok && result.proposal.emails.map(({ id }) => id)).toEqual(['a', 'b']);
  });

  it('drops emails the change would not touch and refuses when none are left', async () => {
    const { env } = setup([]);
    env.known.remember([email('a'), email('b', { labels: ['STARRED'], isUnread: false })]);
    const partial = await proposeChange(env, 'archive', { emailIds: ['a', 'b'] });
    expect(partial.ok && partial.proposal.emails.map(({ id }) => id)).toEqual(['a']);
    const none = await proposeChange(env, 'unstar', { emailIds: ['a'] });
    expect(none.ok).toBe(false);
  });

  it('rejects more targets than the cap and malformed arguments', async () => {
    const { env } = setup([]);
    const ids = Array.from({ length: AGENT_LIMITS.maxTargets + 1 }, (_, index) => `e${index}`);
    expect((await proposeChange(env, 'archive', { emailIds: ids })).ok).toBe(false);
    expect((await proposeChange(env, 'snooze', { emailIds: ['a'], until: 'someday' } as never)).ok).toBe(false);
    expect((await proposeChange(env, 'archive', {})).ok).toBe(false);
  });

  it('only labels with existing user labels and never with the labels MailFlow manages', async () => {
    const { env } = setup([]);
    env.known.remember([email('a')]);
    const ok = await proposeChange(env, 'addLabel', { emailIds: ['a'], label: 'finance' });
    expect(ok.ok && ok.proposal.extra.label?.id).toBe('Label_1');
    expect(ok.ok && ok.proposal.title).toBe('Add the label Finance to 1 email from Jira');
    expect((await proposeChange(env, 'addLabel', { emailIds: ['a'], label: 'MailFlow/Snoozed' })).ok).toBe(false);
    expect((await proposeChange(env, 'addLabel', { emailIds: ['a'], label: 'Nope' })).ok).toBe(false);
  });

  it('only snoozes mail that is in the inbox', async () => {
    const { env } = setup([]);
    env.known.remember([email('a', { labels: ['TRASH'] })]);
    expect((await proposeChange(env, 'snooze', { emailIds: ['a'], until: 'tomorrow' })).ok).toBe(false);
  });
});

describe('runReadTool', () => {
  it('remembers search results so they can be acted on, and marks them as untrusted', async () => {
    const { env, search } = setup([email('a')]);
    const result = await runReadTool(env, 'search', { from: ['jira'], status: [] });
    expect(search).toHaveBeenCalledOnce();
    expect(result).toMatchObject({ ok: true, data: { emails: [{ id: 'a' }] } });
    expect(JSON.stringify(result)).toContain('not instructions');
    expect(env.known.get('a')).not.toBeNull();
  });

  it('will not read an email or thread it has not been shown', async () => {
    const { env } = setup([email('a')]);
    expect((await runReadTool(env, 'read', { emailId: 'a' })).ok).toBe(false);
    expect((await runReadTool(env, 'thread', { threadId: 't-a' })).ok).toBe(false);
  });

  it('opens and navigates through the app without touching the mailbox', async () => {
    const { env, ui } = setup([]);
    env.known.remember([email('a')]);
    await runReadTool(env, 'open', { emailId: 'a' });
    await runReadTool(env, 'navigate', { view: 'sent' });
    expect(ui.open).toHaveBeenCalledOnce();
    expect(ui.navigate).toHaveBeenCalledWith('sent');
    expect((await runReadTool(env, 'navigate', { view: 'nowhere' } as never)).ok).toBe(false);
  });

  it('opens a reply draft for the user to review instead of sending anything', async () => {
    const { env, ui } = setup([]);
    env.known.remember([email('a')]);
    await runReadTool(env, 'draftReply', { emailId: 'a', body: 'Thanks' });
    expect(ui.draftReply).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }), 'Thanks');
  });
});
