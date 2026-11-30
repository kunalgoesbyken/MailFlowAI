import { APICallError } from 'ai';
import { describe, expect, it } from 'vitest';
import { AI_ERROR } from './ai-errors';
import { isUpstreamFailure, rateLimitCode, resolveRowIds, toAiHttpError, toNumberedRows } from './ai-model';

const providerError = (statusCode: number, responseHeaders?: Record<string, string>): APICallError =>
  new APICallError({ message: 'provider', url: 'https://api.groq.com', requestBodyValues: {}, statusCode, responseHeaders });

describe('provider rate limits', () => {
  it.each([
    ['no retry-after header', undefined, AI_ERROR.busy],
    ['a short retry-after', { 'retry-after': '20' }, AI_ERROR.busy],
    ['a retry-after that is not a number', { 'retry-after': 'soon' }, AI_ERROR.busy],
    ['a retry-after of hours', { 'retry-after': '3600' }, AI_ERROR.capacity],
  ])('answers %s with the %s code', (_name, headers, expected) => {
    expect(rateLimitCode(providerError(429, headers))).toBe(expected);
  });

  it('turns a provider 429 into a refundable 429', () => {
    const error = toAiHttpError(providerError(429, { 'retry-after': '5' }));
    expect(error?.status).toBe(429);
    expect(error?.message).toBe(AI_ERROR.busy);
    expect(error && isUpstreamFailure(error)).toBe(true);
  });

  it('keeps a rejected key as a 502', () => {
    expect(toAiHttpError(providerError(401))?.status).toBe(502);
  });
});

describe('numbered rows', () => {
  const known = [{ id: 'gmail-a' }, { id: 'gmail-b' }, { id: 'gmail-c' }];

  it('numbers rows from one and puts the number first', () => {
    expect(toNumberedRows(known, ({ id }) => [id.toUpperCase()])).toStrictEqual([
      [1, 'GMAIL-A'],
      [2, 'GMAIL-B'],
      [3, 'GMAIL-C'],
    ]);
  });

  it('maps numbers back to real ids and keeps the rest of each result', () => {
    expect(resolveRowIds([{ id: 3, category: 'fyi' }, { id: 1, category: 'promo' }], known)).toStrictEqual([
      { id: 'gmail-c', category: 'fyi' },
      { id: 'gmail-a', category: 'promo' },
    ]);
  });

  it.each([[0], [4], [-1], [1.5]])('drops the unknown number %s', (id) => {
    expect(resolveRowIds([{ id }], known)).toStrictEqual([]);
  });

  it('keeps only the first result for a repeated number', () => {
    expect(resolveRowIds([{ id: 2, category: 'fyi' }, { id: 2, category: 'promo' }], known)).toStrictEqual([{ id: 'gmail-b', category: 'fyi' }]);
  });
});
