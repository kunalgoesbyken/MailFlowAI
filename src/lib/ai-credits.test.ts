import { describe, expect, it } from 'vitest';
import { AI_ERROR } from '@/lib/ai-errors';
import { HttpError } from '@/lib/errors';
import { DAY_MS, MINUTE_MS } from '@/lib/time';
import { createCreditLedger } from './ai-credits';

const LIMIT = 5;
const USER = 'user-a';
const MAX_RUN_CALLS = 4;
const NOW = Date.UTC(2026, 10, 25, 9, 0, 0);
const FORGED_ID = '3f0c1d52-6a53-4b8e-9d52-0a9d5f6b7c11';

type Ledger = ReturnType<typeof createCreditLedger>;

const remaining = (ledger: Ledger, key = USER, now = NOW): number => ledger.peek(key, LIMIT, now).remaining;

const ledgerWithIds = (options: Parameters<typeof createCreditLedger>[0] = {}): Ledger => {
  let issued = 0;
  return createCreditLedger({ newRunId: () => `run-${++issued}`, ...options });
};

const openRun = (ledger: Ledger, key = USER, now = NOW): string => {
  const reservation = ledger.reserve(key, LIMIT, { maxRunCalls: MAX_RUN_CALLS, now });
  reservation.confirm();
  const id = reservation.runId();
  if (!id) throw new Error('the run was not opened');
  return id;
};

describe('credit ledger', () => {
  it('charges one credit for every request without a run', () => {
    const ledger = ledgerWithIds();
    ledger.reserve(USER, LIMIT, { now: NOW });
    ledger.reserve(USER, LIMIT, { now: NOW });
    expect(remaining(ledger)).toBe(LIMIT - 2);
  });

  it('refunds a failed request once', () => {
    const ledger = ledgerWithIds();
    const reservation = ledger.reserve(USER, LIMIT, { now: NOW });
    reservation.refund();
    reservation.refund();
    expect(remaining(ledger)).toBe(LIMIT);
  });

  it('keeps the credit of a request that was confirmed', () => {
    const ledger = ledgerWithIds();
    const reservation = ledger.reserve(USER, LIMIT, { now: NOW });
    reservation.confirm();
    reservation.refund();
    expect(remaining(ledger)).toBe(LIMIT - 1);
  });

  it('rejects with the exhausted code when no credit is left', () => {
    const ledger = ledgerWithIds();
    ledger.reserve(USER, 1, { now: NOW });
    expect(() => ledger.reserve(USER, 1, { now: NOW })).toThrow(AI_ERROR.creditsExhausted);
  });
});

describe('credit ledger runs', () => {
  it('ignores a run id on a route that does not allow runs', () => {
    const ledger = ledgerWithIds();
    const id = openRun(ledger);
    ledger.reserve(USER, LIMIT, { runId: id, now: NOW });
    ledger.reserve(USER, LIMIT, { runId: id, now: NOW });
    expect(remaining(ledger)).toBe(LIMIT - 3);
  });

  it('never issues a run id on a route that does not allow runs', () => {
    const reservation = ledgerWithIds().reserve(USER, LIMIT, { now: NOW });
    reservation.confirm();
    expect(reservation.runId()).toBeNull();
  });

  it('issues the run id only after the opening request is confirmed', () => {
    const reservation = ledgerWithIds().reserve(USER, LIMIT, { maxRunCalls: MAX_RUN_CALLS, now: NOW });
    expect(reservation.runId()).toBeNull();
    reservation.confirm();
    expect(reservation.runId()).toBe('run-1');
  });

  it('does not issue a run id for an opening request that was refunded', () => {
    const reservation = ledgerWithIds().reserve(USER, LIMIT, { maxRunCalls: MAX_RUN_CALLS, now: NOW });
    reservation.refund();
    reservation.confirm();
    expect(reservation.runId()).toBeNull();
  });

  it('charges one credit for every request of a run', () => {
    const ledger = ledgerWithIds();
    const id = openRun(ledger);
    for (let call = 1; call < MAX_RUN_CALLS; call++) {
      const joined = ledger.reserve(USER, LIMIT, { runId: id, maxRunCalls: MAX_RUN_CALLS, now: NOW });
      expect(joined.runId()).toBe(id);
    }
    expect(remaining(ledger)).toBe(LIMIT - 1);
  });

  it('opens a new run and charges again for an id the server never issued', () => {
    const ledger = ledgerWithIds();
    openRun(ledger);
    const forged = ledger.reserve(USER, LIMIT, { runId: FORGED_ID, maxRunCalls: MAX_RUN_CALLS, now: NOW });
    forged.confirm();
    expect(remaining(ledger)).toBe(LIMIT - 2);
    expect(forged.runId()).not.toBe(FORGED_ID);
  });

  it('does not let one user join the run of another', () => {
    const ledger = ledgerWithIds();
    const id = openRun(ledger, 'user-a');
    ledger.reserve('user-b', LIMIT, { runId: id, maxRunCalls: MAX_RUN_CALLS, now: NOW });
    expect(remaining(ledger, 'user-b')).toBe(LIMIT - 1);
  });

  it('never refunds a joined request, so it cannot give back the shared credit', () => {
    const ledger = ledgerWithIds();
    const id = openRun(ledger);
    const joined = ledger.reserve(USER, LIMIT, { runId: id, maxRunCalls: MAX_RUN_CALLS, now: NOW });
    joined.refund();
    expect(remaining(ledger)).toBe(LIMIT - 1);
  });

  it('charges again once a run has used all the requests its route allows', () => {
    const ledger = ledgerWithIds();
    const id = openRun(ledger);
    for (let call = 1; call < MAX_RUN_CALLS; call++) ledger.reserve(USER, LIMIT, { runId: id, maxRunCalls: MAX_RUN_CALLS, now: NOW });
    const next = ledger.reserve(USER, LIMIT, { runId: id, maxRunCalls: MAX_RUN_CALLS, now: NOW });
    next.confirm();
    expect(remaining(ledger)).toBe(LIMIT - 2);
    expect(next.runId()).not.toBe(id);
  });

  it('applies the cap of the route that is called, not the one that opened the run', () => {
    const ledger = ledgerWithIds();
    const id = openRun(ledger);
    ledger.reserve(USER, LIMIT, { runId: id, maxRunCalls: 1, now: NOW });
    expect(remaining(ledger)).toBe(LIMIT - 2);
  });

  it('charges again once a run has expired', () => {
    const ledger = ledgerWithIds({ runTtlMs: 10 * MINUTE_MS });
    const id = openRun(ledger);
    const later = NOW + 11 * MINUTE_MS;
    ledger.reserve(USER, LIMIT, { runId: id, maxRunCalls: MAX_RUN_CALLS, now: later });
    expect(remaining(ledger, USER, later)).toBe(LIMIT - 2);
  });

  it('charges again on the next day', () => {
    const ledger = ledgerWithIds();
    const id = openRun(ledger);
    const tomorrow = NOW + DAY_MS;
    ledger.reserve(USER, LIMIT, { runId: id, maxRunCalls: MAX_RUN_CALLS, now: tomorrow });
    expect(remaining(ledger, USER, tomorrow)).toBe(LIMIT - 1);
  });

  it('lets a run finish after its credit was the last one', () => {
    const ledger = ledgerWithIds();
    const opener = ledger.reserve(USER, 1, { maxRunCalls: MAX_RUN_CALLS, now: NOW });
    opener.confirm();
    const id = opener.runId() ?? '';
    expect(() => ledger.reserve(USER, 1, { runId: id, maxRunCalls: MAX_RUN_CALLS, now: NOW })).not.toThrow();
    expect(() => ledger.reserve(USER, 1, { now: NOW })).toThrow(HttpError);
  });

  it.each(['__proto__', 'constructor', ''])('treats the forged run id %j as unknown', (runId) => {
    const ledger = ledgerWithIds();
    ledger.reserve(USER, LIMIT, { runId, maxRunCalls: MAX_RUN_CALLS, now: NOW });
    ledger.reserve(USER, LIMIT, { runId, maxRunCalls: MAX_RUN_CALLS, now: NOW });
    expect(remaining(ledger)).toBe(LIMIT - 2);
  });
});
