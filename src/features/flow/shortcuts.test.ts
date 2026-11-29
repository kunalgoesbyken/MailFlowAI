import { describe, expect, it } from 'vitest';
import { getShortcutGroups, SHORTCUT_KEYS, shortcutKey } from './shortcuts';

const press = (key: string, code: string, extra: { shiftKey?: boolean; isComposing?: boolean } = {}) =>
  shortcutKey({ key, code, shiftKey: false, isComposing: false, ...extra });

describe('shortcutKey', () => {
  it.each([
    ['j', 'KeyJ', 'j'],
    ['a', 'KeyQ', 'a'],
    ['?', 'Slash', '?'],
    ['#', 'Digit3', '#'],
    ['Escape', 'Escape', 'Escape'],
  ])('uses the layout character %s from %s', (key, code, expected) => {
    expect(press(key, code)).toBe(expected);
  });

  it.each([
    ['о', 'KeyJ', 'j'],
    ['ε', 'KeyE', 'e'],
    ['ר', 'KeyR', 'r'],
  ])('maps the non-Latin letter %s on %s to its Latin key', (key, code, expected) => {
    expect(press(key, code)).toBe(expected);
  });

  it('keeps Shift on non-Latin layouts so it cannot trigger a lower-case shortcut', () => {
    expect(press('О', 'KeyJ', { shiftKey: true })).toBe('J');
  });

  it('ignores keys pressed while an input method is composing', () => {
    expect(press('j', 'KeyJ', { isComposing: true })).toBeNull();
    expect(press('Process', 'KeyJ')).toBeNull();
  });

  it('ignores non-Latin characters that do not sit on a letter key', () => {
    expect(press('é', 'Digit2')).toBeNull();
    expect(press('ß', 'Minus')).toBeNull();
  });
});

describe('getShortcutGroups', () => {
  it('lists every single-key shortcut from the shared key table', () => {
    const listed = getShortcutGroups().flatMap((group) => group.items.flatMap((item) => item.keys));
    const singleKeys = Object.entries(SHORTCUT_KEYS)
      .filter(([action]) => action !== 'palette' && action !== 'back')
      .map(([, key]) => key);
    for (const key of singleKeys) expect(listed).toContain(key);
  });
});
