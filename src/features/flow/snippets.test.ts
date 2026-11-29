import { describe, expect, it } from 'vitest';
import { findExpansion, normalizeTrigger, validateSnippet, type Snippet } from './snippets';

const snippet = (id: string, trigger: string, body = 'text'): Snippet => ({ id, trigger, body });

describe('normalizeTrigger', () => {
  it('adds the prefix, trims and lower cases', () => {
    expect(normalizeTrigger('  Thanks ')).toBe(';thanks');
    expect(normalizeTrigger(';Thanks')).toBe(';thanks');
  });

  it('folds full-width input from CJK keyboards and accented capitals', () => {
    expect(normalizeTrigger('；ＴＨＸ')).toBe(';thx');
    expect(normalizeTrigger('Été')).toBe(';été');
  });
});

describe('validateSnippet', () => {
  const existing = [snippet('1', ';thanks')];

  it('accepts a fresh trigger with a body', () => {
    expect(validateSnippet({ trigger: 'sig', body: 'Best,\nMe' }, existing, null)).toBeNull();
  });

  it('rejects empty triggers, bare prefixes and triggers with spaces', () => {
    expect(validateSnippet({ trigger: '', body: 'x' }, existing, null)).toBe('Enter a trigger');
    expect(validateSnippet({ trigger: ' ; ', body: 'x' }, existing, null)).toBe('Enter a trigger');
    expect(validateSnippet({ trigger: 'two words', body: 'x' }, existing, null)).toBe('A trigger cannot contain spaces');
    expect(validateSnippet({ trigger: 'tab\there', body: 'x' }, existing, null)).toBe('A trigger cannot contain spaces');
  });

  it('rejects an empty or blank body', () => {
    expect(validateSnippet({ trigger: 'a', body: '   \n' }, existing, null)).toBe('Enter the text to insert');
  });

  it('rejects duplicates, but lets a snippet keep its own trigger while editing', () => {
    expect(validateSnippet({ trigger: 'THANKS', body: 'x' }, existing, null)).toBe('Another snippet already uses this trigger');
    expect(validateSnippet({ trigger: ';thanks', body: 'new' }, existing, '1')).toBeNull();
    expect(validateSnippet({ trigger: ';thanks', body: 'new' }, existing, '2')).toBe('Another snippet already uses this trigger');
  });
});

describe('findExpansion', () => {
  const snippets = [snippet('1', ';thanks', 'Thank you!'), snippet('2', ';sig')];

  it('finds the trigger that ends at the caret', () => {
    const text = 'Hello ;thanks';
    expect(findExpansion(text, text.length, snippets)).toEqual({ start: 6, snippet: snippets[0] });
  });

  it('matches case insensitively', () => {
    expect(findExpansion(';THANKS', 7, snippets)?.snippet.id).toBe('1');
  });

  it('only expands the word before the caret, not later text', () => {
    const text = 'a ;sig more';
    expect(findExpansion(text, 6, snippets)).toEqual({ start: 2, snippet: snippets[1] });
    expect(findExpansion(text, text.length, snippets)).toBeNull();
  });

  it('does not expand partial triggers or when nothing matches', () => {
    expect(findExpansion(';thank', 6, snippets)).toBeNull();
    expect(findExpansion('x;thanks', 8, snippets)).toBeNull();
    expect(findExpansion('', 0, snippets)).toBeNull();
  });

  it('works after a newline', () => {
    expect(findExpansion('hi\n;sig', 7, snippets)?.start).toBe(3);
  });
});

describe('findExpansion with non-Latin input', () => {
  it('expands a trigger typed with a full-width prefix and Unicode letters', () => {
    const thanks = snippet('1', ';ありがとう', 'どうもありがとうございます');
    const text = 'よろしく ；ありがとう';
    expect(findExpansion(text, text.length, [thanks])).toStrictEqual({ start: 5, snippet: thanks });
  });
});
