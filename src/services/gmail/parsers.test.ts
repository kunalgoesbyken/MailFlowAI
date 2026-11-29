import { describe, expect, it } from 'vitest';
import type { GmailMessage, GmailMessagePayload } from '@/types/email';
import { parseMessage } from './parsers';

const message = (headers: Record<string, string>, payload: GmailMessagePayload = {}): GmailMessage => ({
  id: 'm1',
  threadId: 't1',
  payload: { ...payload, headers: Object.entries(headers).map(([name, value]) => ({ name, value })) },
});

describe('parseMessage mail signals', () => {
  it.each([
    ['List-Id', { 'List-Id': '<news.example.com>' }],
    ['Precedence bulk', { Precedence: 'bulk' }],
    ['Precedence list with a parameter', { precedence: 'List; x=1' }],
    ['Precedence junk', { Precedence: ' JUNK ' }],
  ])('flags %s as bulk', (_name, headers) => {
    expect(parseMessage(message(headers)).isBulk).toBe(true);
  });

  it.each([
    ['no headers', {}],
    ['an empty List-Id', { 'List-Id': ' ' }],
    ['Precedence first-class', { Precedence: 'first-class' }],
    ['only List-Unsubscribe', { 'List-Unsubscribe': '<mailto:x@y.z>' }],
  ])('does not flag %s as bulk', (_name, headers) => {
    expect(parseMessage(message(headers)).isBulk).toBe(false);
  });

  it.each(['text/calendar', 'application/ics', 'TEXT/CALENDAR'])('finds a %s part nested in a multipart message', (mimeType) => {
    const payload: GmailMessagePayload = {
      mimeType: 'multipart/mixed',
      parts: [{ mimeType: 'multipart/alternative', parts: [{ mimeType: 'text/plain' }, { mimeType }] }],
    };
    expect(parseMessage(message({}, payload)).hasCalendarPart).toBe(true);
  });

  it('does not flag a message without a calendar part', () => {
    const payload: GmailMessagePayload = { mimeType: 'multipart/alternative', parts: [{ mimeType: 'text/plain' }, { mimeType: 'text/html' }] };
    expect(parseMessage(message({}, payload)).hasCalendarPart).toBe(false);
  });
});
