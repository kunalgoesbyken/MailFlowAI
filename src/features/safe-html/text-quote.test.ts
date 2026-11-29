import { describe, expect, it } from 'vitest';
import { QUOTE_DIVIDER } from '@/features/voice/reply-compose';
import { splitTextQuote } from './text-quote';

describe('splitTextQuote', () => {
  it('trims a trailing block of quoted lines with its attribution', () => {
    const body = 'Sounds good.\n\nOn Mon, Ana wrote:\n> Can we meet?\n> Thanks';
    const { own, quoted } = splitTextQuote(body);
    expect(own).toBe('Sounds good.');
    expect(quoted.trim()).toBe('On Mon, Ana wrote:\n> Can we meet?\n> Thanks');
  });

  it('trims from the reply divider MailFlow writes', () => {
    const body = `Danke!${QUOTE_DIVIDER}Am Montag schrieb Ana:\nHallo`;
    expect(splitTextQuote(body).own).toBe('Danke!');
  });

  it('trims from an Outlook original message marker', () => {
    expect(splitTextQuote('好的\n-----Original Message-----\nFrom: x').own).toBe('好的');
  });

  it('keeps inline quotes that are answered below', () => {
    const body = '> question one\nanswer one\n> question two\nanswer two';
    expect(splitTextQuote(body)).toEqual({ own: body, quoted: '' });
  });

  it('shows everything when the message is only a quote', () => {
    const body = '> forwarded line\n> another';
    expect(splitTextQuote(body)).toEqual({ own: body, quoted: '' });
  });
});
