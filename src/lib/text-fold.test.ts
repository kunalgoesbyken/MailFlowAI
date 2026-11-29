import { afterEach, describe, expect, it, vi } from 'vitest';
import { foldIgnoringAccents, foldText } from './text-fold';

describe('foldText', () => {
  it.each([
    ['STRASSE', 'Straße'],
    ['ΣΊΣΥΦΟΣ', 'σίσυφος'],
    ['ＩＮＶＯＩＣＥ', 'invoice'],
    ['ﬁnance', 'FINANCE'],
    ['TITLE', 'title'],
    ['ÉTÉ', 'été'],
  ])('folds %s and %s to the same text', (a, b) => {
    expect(foldText(a)).toBe(foldText(b));
  });

  it.each([
    ['café', 'cafe'],
    ['請求書', '請求'],
  ])('keeps %s and %s apart', (a, b) => {
    expect(foldText(a)).not.toBe(foldText(b));
  });

  describe('under a Turkish runtime locale', () => {
    afterEach(() => vi.restoreAllMocks());

    it('does not turn I into a dotless i', () => {
      vi.spyOn(String.prototype, 'toLocaleLowerCase').mockImplementation(function (this: string): string {
        return this.split('I').join('ı').toLowerCase();
      });
      expect(foldText('TITLE')).toBe('title');
    });
  });
});

describe('foldIgnoringAccents', () => {
  it.each([
    ['café', 'CAFE'],
    ['Réserver une démo', 'reserver une demo'],
    ['STRASSE', 'Straße'],
  ])('folds %s and %s to the same text', (a, b) => {
    expect(foldIgnoringAccents(a)).toBe(foldIgnoringAccents(b));
  });

  it('keeps marks that are part of a script, not an accent', () => {
    expect(foldIgnoringAccents('हिंदी')).toBe('हिंदी');
  });
});
