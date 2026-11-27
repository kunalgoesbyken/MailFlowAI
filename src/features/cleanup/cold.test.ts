import { describe, expect, it } from 'vitest';
import { countSenders, scoreColdEmail } from './cold';
import type { ScannedMessage } from './types';

const message = (overrides: Partial<ScannedMessage> = {}): ScannedMessage => ({
  id: 'm',
  threadId: 't',
  labelIds: ['INBOX'],
  senderEmail: 'stranger@startup.io',
  senderName: 'Stranger',
  subject: 'Hello',
  snippet: '',
  dateMs: 0,
  unsubscribe: null,
  ...overrides,
});

const context = (senderCounts: [string, number][] = [], known: string[] = []) => ({
  senderCounts: new Map(senderCounts),
  knownCorrespondents: new Set(known),
});

describe('countSenders', () => {
  it('counts messages per sender', () => {
    const counts = countSenders([message({ senderEmail: 'a' }), message({ senderEmail: 'a' }), message({ senderEmail: 'b' })]);
    expect(Object.fromEntries(counts)).toEqual({ a: 2, b: 1 });
  });
});

describe('scoreColdEmail', () => {
  it('never flags someone I have written to', () => {
    const result = scoreColdEmail(
      message({ subject: 'Re: quick question, book a call', snippet: 'free trial' }),
      context([['stranger@startup.io', 1]], ['stranger@startup.io'])
    );
    expect(result).toEqual({ score: 0, level: 'clear', signals: [], known: true });
  });

  it('flags a first time sender with sales wording and a fake reply as cold', () => {
    const result = scoreColdEmail(
      message({ subject: 'Re: quick question', snippet: 'can we book a call? happy to share a free audit' }),
      context([['stranger@startup.io', 1]])
    );
    expect(result.level).toBe('cold');
    expect(result.signals).toEqual(expect.arrayContaining(['firstTimeSender', 'noUnsubscribeHeader', 'salesPhrase', 'fakeReply']));
  });

  it('keeps a plain first message from a stranger below the cold line', () => {
    const result = scoreColdEmail(message(), context([['stranger@startup.io', 1]]));
    expect(result.level).toBe('borderline');
    expect(result.signals).toEqual(['firstTimeSender', 'noUnsubscribeHeader']);
  });

  it('treats a sender that mails repeatedly with an unsubscribe header as clear', () => {
    const result = scoreColdEmail(
      message({ unsubscribe: { oneClick: false, httpsUrl: 'https://x.example/u' } }),
      context([['stranger@startup.io', 12]])
    );
    expect(result).toMatchObject({ level: 'clear', score: 0, signals: [] });
  });

  it('pushes automated senders and Gmail update mail down', () => {
    const noreply = scoreColdEmail(
      message({ senderEmail: 'no-reply@bank.com', subject: 'Re: your statement', labelIds: ['INBOX', 'CATEGORY_UPDATES'] }),
      context([['no-reply@bank.com', 1]])
    );
    expect(noreply.level).toBe('clear');
    expect(noreply.signals).toEqual(expect.arrayContaining(['automatedSender', 'automatedCategory']));
  });

  it('caps the contribution of repeated sales phrases', () => {
    const snippet = 'quick question quick call quick chat just following up circling back touching base reaching out';
    const result = scoreColdEmail(message({ snippet, unsubscribe: { oneClick: false, httpsUrl: 'https://x.example/u' } }), context([['stranger@startup.io', 5]]));
    expect(result.score).toBe(3);
  });

  it('matches fake reply prefixes after trimming and ignoring case', () => {
    const result = scoreColdEmail(message({ subject: '  FWD: invoice' }), context([['stranger@startup.io', 5]]));
    expect(result.signals).toContain('fakeReply');
  });

  it('handles a sender without an at sign without throwing', () => {
    expect(() => scoreColdEmail(message({ senderEmail: 'unknown sender' }), context())).not.toThrow();
  });
});
