import { describe, expect, it } from 'vitest';
import { AI_ERROR } from '@/lib/ai-errors';
import { HttpError } from '@/lib/errors';
import { DAY_MS, MINUTE_MS } from '@/lib/time';
import { createCreditLedger } from './ai-credits';

const LIMIT = 5;
const USER = 'user-a';
const RUN = '3f0c1d52-6a53-4b8e-9d52-0a9d5f6b7c11';
const OTHER_RUN = '9a1c2e30-1b2c-4d3e-8f40-5a6b7c8d9e0f';
const NOW = Date.UTC(2026, 10, 25, 9, 0, 0);

const remaining = (ledger: ReturnType<typeof createCreditLedger>, key = USER): number => ledger.peek(key, LIMIT, NOW).remaining;

describe('credit ledger runs', () => {
  it('charges one credit for every request without a run id', () => {
    const ledger = createCreditLedger();
    ledger.reserve(USER, LIMIT, { now: NOW });
    ledger.reserve(USER, LIMIT, { now: NOW });
    expect(remaining(ledger)).toBe(LIMIT - 2);
  });

  it('charges one credit for every request of one run', () => {
    const ledger = createCreditLedger();
    for (let call = 0; call < 4; call++) ledger.reserve(USER, LIMIT, { runId: RUN, now: NOW });
    expect(remaining(ledger)).toBe(LIMIT - 1);
  });

  it('charges separately for different runs', () => {
    const ledger = createCreditLedger();
    ledger.reserve(USER, LIMIT, { runId: RUN, now: NOW });
    ledger.reserve(USER, LIMIT, { runId: OTHER_RUN, now: NOW });
    expect(remaining(ledger)).toBe(LIMIT - 2);
  });

  it('does not share a run between users', () => {
    const ledger = createCreditLedger();
    ledger.reserve('user-a', LIMIT, { runId: RUN, now: NOW });
    ledger.reserve('user-b', LIMIT, { runId: RUN, now: NOW });
    expect(remaining(ledger, 'user-a')).toBe(LIMIT - 1);
    expect(remaining(ledger, 'user-b')).toBe(LIMIT - 1);
  });

  it('refunds the credit when the first request of a run fails', () => {
    const ledger = createCreditLedger();
    ledger.reserve(USER, LIMIT, { runId: RUN, now: NOW }).refund();
    expect(remaining(ledger)).toBe(LIMIT);
  });

  it('charges again when a run retries after its first request failed', () => {
    const ledger = createCreditLedger();
    ledger.reserve(USER, LIMIT, { runId: RUN, now: NOW }).refund();
    ledger.reserve(USER, LIMIT, { runId: RUN, now: NOW });
    ledger.reserve(USER, LIMIT, { runId: RUN, now: NOW });
    expect(remaining(ledger)).toBe(LIMIT - 1);
  });

  it('keeps the credit when a later request of a delivered run fails', () => {
    const ledger = createCreditLedger();
    ledger.reserve(USER, LIMIT, { runId: RUN, now: NOW }).confirm();
    ledger.reserve(USER, LIMIT, { runId: RUN, now: NOW }).refund();
    expect(remaining(ledger)).toBe(LIMIT - 1);
  });

  it('refunds a plain request only once', () => {
    const ledger = createCreditLedger();
    const reservation = ledger.reserve(USER, LIMIT, { now: NOW });
    reservation.refund();
    reservation.refund();
    expect(remaining(ledger)).toBe(LIMIT);
  });

  it('lets a run finish after its credit was the last one', () => {
    const ledger = createCreditLedger();
    ledger.reserve(USER, 1, { runId: RUN, now: NOW });
    expect(() => ledger.reserve(USER, 1, { runId: RUN, now: NOW })).not.toThrow();
    expect(() => ledger.reserve(USER, 1, { now: NOW })).toThrow(HttpError);
  });

  it('rejects a new run with the exhausted code when no credit is left', () => {
    const ledger = createCreditLedger();
    ledger.reserve(USER, 1, { now: NOW });
    expect(() => ledger.reserve(USER, 1, { runId: RUN, now: NOW })).toThrow(AI_ERROR.creditsExhausted);
  });

  it('charges again once a run has used its request allowance', () => {
    const ledger = createCreditLedger({ runMaxCalls: 3 });
    for (let call = 0; call < 4; call++) ledger.reserve(USER, LIMIT, { runId: RUN, now: NOW });
    expect(remaining(ledger)).toBe(LIMIT - 2);
  });

  it('charges again once a run has expired', () => {
    const ledger = createCreditLedger({ runTtlMs: 10 * MINUTE_MS });
    ledger.reserve(USER, LIMIT, { runId: RUN, now: NOW });
    ledger.reserve(USER, LIMIT, { runId: RUN, now: NOW + 11 * MINUTE_MS });
    expect(ledger.peek(USER, LIMIT, NOW + 11 * MINUTE_MS).remaining).toBe(LIMIT - 2);
  });

  it('charges again on the next day', () => {
    const ledger = createCreditLedger();
    ledger.reserve(USER, LIMIT, { runId: RUN, now: NOW });
    ledger.reserve(USER, LIMIT, { runId: RUN, now: NOW + DAY_MS });
    expect(ledger.peek(USER, LIMIT, NOW + DAY_MS).remaining).toBe(LIMIT - 1);
  });

  it.each([
    ['__proto__', LIMIT - 1],
    ['constructor', LIMIT - 1],
    ['', LIMIT - 2],
  ])('treats the run id %j as a plain value', (runId, expected) => {
    const ledger = createCreditLedger();
    ledger.reserve(USER, LIMIT, { runId, now: NOW });
    ledger.reserve(USER, LIMIT, { runId, now: NOW });
    expect(remaining(ledger)).toBe(expected);
  });
});
