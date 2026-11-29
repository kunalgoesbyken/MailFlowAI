import { describe, expect, it } from 'vitest';
import { createSessionCache } from './session-cache';

describe('session cache', () => {
  it('returns what was stored', () => {
    const cache = createSessionCache<string[]>(2);
    cache.set('a', ['x']);
    expect(cache.get('a')).toStrictEqual(['x']);
  });

  it('returns undefined for an unknown key', () => {
    expect(createSessionCache<string>(2).get('missing')).toBeUndefined();
  });

  it('drops the least recently used entry past its size', () => {
    const cache = createSessionCache<number>(2);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.get('a');
    cache.set('c', 3);
    expect([cache.get('a'), cache.get('b'), cache.get('c')]).toStrictEqual([1, undefined, 3]);
  });

  it('keeps empty values', () => {
    const cache = createSessionCache<string[]>(2);
    cache.set('none', []);
    expect(cache.get('none')).toStrictEqual([]);
  });
});
