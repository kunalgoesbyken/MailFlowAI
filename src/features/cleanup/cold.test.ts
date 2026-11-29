import { describe, expect, it } from 'vitest';
import { buildColdRows, countSenders, scoreColdEmail, toColdCandidate } from './cold';
import { COLD_AI_LIMITS } from './limits';
import { senderKey } from './sender-key';
import type { ScannedMessage } from './types';

const message = (overrides: Partial<ScannedMessage> = {}): ScannedMessage => {
  const senderEmail = overrides.senderEmail ?? 'stranger@startup.io';
  return {
    id: 'm',
    threadId: 't',
    labelIds: ['INBOX'],
    senderEmail,
    senderKey: senderKey(senderEmail),
    senderName: 'Stranger',
    subject: 'Hello',
    snippet: '',
    dateMs: 0,
    hasReplyHeaders: false,
    isAutomated: false,
    unsubscribe: null,
    ...overrides,
  };
};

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

  it.each(['AW: Angebot', 'SV: Möte', 'Antw: offerte', 'RIF: proposta', 'Re[2]: hello', 'RE : bonjour', '回复：项目', 'WG: Rechnung', 'TR: devis'])(
    'treats the localized prefix in %s as a fake reply when no reply headers exist',
    (subject) => {
      expect(scoreColdEmail(message({ subject }), context([['stranger@startup.io', 5]])).signals).toContain('fakeReply');
    }
  );

  it('does not call a real reply with reply headers fake', () => {
    const result = scoreColdEmail(message({ subject: 'Re: our call', hasReplyHeaders: true }), context([['stranger@startup.io', 5]]));
    expect(result.signals).not.toContain('fakeReply');
  });

  it('does not read a colon inside a normal subject as a reply prefix', () => {
    const result = scoreColdEmail(message({ subject: 'Agenda: Monday sync' }), context([['stranger@startup.io', 5]]));
    expect(result.signals).not.toContain('fakeReply');
  });

  it.each([
    ['French with accents', 'Réserver une démo cette semaine ?'],
    ['French typed without accents', 'reserver une demo cette semaine ?'],
    ['Spanish in capitals', 'PRUEBA GRATUITA para su equipo'],
    ['German', 'Kostenlose Beratung für Ihr Team'],
  ])('finds sales wording in %s', (_label, snippet) => {
    expect(scoreColdEmail(message({ snippet }), context([['stranger@startup.io', 5]])).signals).toContain('salesPhrase');
  });

  it('pushes mail from mailing systems down using headers rather than words', () => {
    const result = scoreColdEmail(message({ subject: 'Hola', isAutomated: true }), context([['stranger@startup.io', 1]]));
    expect(result.signals).toContain('automatedHeaders');
    expect(result.level).toBe('clear');
  });

  it.each(['no_reply@bank.com', 'Do.Not.Reply@bank.com', 'noreply+statement@bank.com', 'MAILER-DAEMON@mx.bank.com'])(
    'recognises the automated mailbox %s whatever its punctuation, case or tag',
    (senderEmail) => {
      expect(scoreColdEmail(message({ senderEmail }), context()).signals).toContain('automatedSender');
    }
  );

  it('treats a plus-addressed sender as a known correspondent', () => {
    const result = scoreColdEmail(message({ senderEmail: 'bob+sales@x.io' }), context([], [senderKey('Bob@X.io')]));
    expect(result.known).toBe(true);
  });
});

describe('buildColdRows', () => {
  const known = new Set<string>();

  it('skips mail that already has the cold label and sorts by score', () => {
    const rows = buildColdRows({
      messages: [
        message({ id: 'plain' }),
        message({ id: 'labelled', senderEmail: 'old@agency.io', labelIds: ['INBOX', 'COLD'], subject: 'Re: quick question' }),
        message({ id: 'pitch', senderEmail: 'pitch@agency.io', subject: 'Re: quick question', snippet: 'book a demo' }),
      ],
      knownCorrespondents: known,
      coldLabelId: 'COLD',
      verdicts: new Map(),
    });
    expect(rows.map((row) => row.message.id)).toEqual(['pitch', 'plain']);
  });

  it('lets an AI verdict override the local level and carries its reason', () => {
    const rows = buildColdRows({
      messages: [message({ id: 'a' }), message({ id: 'b', senderEmail: 'b@x.io' })],
      knownCorrespondents: known,
      coldLabelId: null,
      verdicts: new Map([
        ['a', { id: 'a', cold: false, reason: 'a customer' }],
        ['b', { id: 'b', cold: true, reason: 'sales pitch' }],
      ]),
    });
    expect(rows.map(({ message: row, level, aiReason }) => [row.id, level, aiReason])).toEqual([['b', 'cold', 'sales pitch']]);
  });
});

describe('toColdCandidate', () => {
  it('caps every field to the server limits without splitting characters', () => {
    const candidate = toColdCandidate(
      message({ senderName: 'N'.repeat(300), subject: '😀'.repeat(150), snippet: 'x'.repeat(400) })
    );
    expect(candidate.from.length).toBeLessThanOrEqual(COLD_AI_LIMITS.fromChars);
    expect(candidate.subject).toBe('😀'.repeat(COLD_AI_LIMITS.subjectChars / 2));
    expect(candidate.snippet).toHaveLength(COLD_AI_LIMITS.snippetChars);
  });
});
