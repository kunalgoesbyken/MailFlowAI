import { describe, expect, it } from 'vitest';
import { replySubject, subjectPrefixKind } from './subject';

describe('subjectPrefixKind', () => {
  it.each([
    ['Re: hi', 'reply'],
    ['RE: hi', 'reply'],
    ['re:hi', 'reply'],
    ['  Re : hi', 'reply'],
    ['Re[3]: hi', 'reply'],
    ['AW: Termin', 'reply'],
    ['SV: Möte', 'reply'],
    ['VS: Kokous', 'reply'],
    ['Odp: Spotkanie', 'reply'],
    ['回复：会议', 'reply'],
    ['ΑΠ: Συνάντηση', 'reply'],
    ['Fwd: hi', 'forward'],
    ['FW: hi', 'forward'],
    ['WG: Rechnung', 'forward'],
    ['TR: devis', 'forward'],
    ['İLT: toplantı', 'forward'],
  ])('reads %s as %s', (subject, kind) => {
    expect(subjectPrefixKind(subject)).toBe(kind);
  });

  it.each(['Hello', 'Agenda: Monday', 'Reminder: pay', ': empty', '', 'Re hi'])('finds no prefix in %j', (subject) => {
    expect(subjectPrefixKind(subject)).toBeNull();
  });
});

describe('replySubject', () => {
  it('adds Re: once and keeps an existing reply prefix in any case or language', () => {
    expect(replySubject('Hello')).toBe('Re: Hello');
    expect(replySubject('RE: Hello')).toBe('RE: Hello');
    expect(replySubject('AW: Hallo')).toBe('AW: Hallo');
    expect(replySubject('Fwd: Hello')).toBe('Re: Fwd: Hello');
    expect(replySubject('')).toBe('Re: ');
  });
});
