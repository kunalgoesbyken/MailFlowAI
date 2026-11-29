import { describe, expect, it } from 'vitest';
import { bestFuzzyScore, fuzzyScore } from './fuzzy';

describe('fuzzyScore', () => {
  it('matches everything for an empty or whitespace only query', () => {
    expect(fuzzyScore('', 'anything')).toBe(0);
    expect(fuzzyScore('   ', 'anything')).toBe(0);
  });

  it('returns null when characters are missing or out of order', () => {
    expect(fuzzyScore('xyz', 'compose')).toBeNull();
    expect(fuzzyScore('ba', 'ab')).toBeNull();
  });

  it('is case insensitive and ignores whitespace in the query', () => {
    expect(fuzzyScore('GO TO', 'Go to inbox')).not.toBeNull();
    expect(fuzzyScore('inb', 'INBOX')).not.toBeNull();
  });

  it('folds Unicode case and compatibility forms', () => {
    expect(fuzzyScore('été', 'ÉTÉ PLANS')).not.toBeNull();
    expect(fuzzyScore('invoice', 'ｉｎｖｏｉｃｅ 42')).not.toBeNull();
    expect(fuzzyScore('σ', 'ΣΟΦΙΑ')).not.toBeNull();
  });

  it('ranks a contiguous substring above a scattered subsequence', () => {
    const contiguous = fuzzyScore('snooze', 'Snooze email') as number;
    const scattered = fuzzyScore('snooze', 'Send notes on opening zero email') as number;
    expect(contiguous).toBeGreaterThan(scattered);
  });

  it('prefers matches at word boundaries', () => {
    const boundary = fuzzyScore('gi', 'Go inbox') as number;
    const inside = fuzzyScore('gi', 'dogs bit') as number;
    expect(boundary).toBeGreaterThan(inside);
  });

  it('prefers shorter text when the match is otherwise equal', () => {
    const short = fuzzyScore('mail', 'mail') as number;
    const long = fuzzyScore('mail', 'mail with a very long tail of words') as number;
    expect(short).toBeGreaterThan(long);
  });

  it('handles unicode without splitting characters', () => {
    expect(fuzzyScore('é', 'café')).not.toBeNull();
    expect(fuzzyScore('😀', 'party 😀')).not.toBeNull();
  });
});

describe('bestFuzzyScore', () => {
  it('returns the highest score across candidates and null when none match', () => {
    expect(bestFuzzyScore('comp', ['Open settings', 'Compose', 'Cleanup'])).toBe(fuzzyScore('comp', 'Compose'));
    expect(bestFuzzyScore('zzz', ['a', 'b'])).toBeNull();
    expect(bestFuzzyScore('a', [])).toBeNull();
  });
});
