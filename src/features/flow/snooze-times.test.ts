import { describe, expect, it, vi } from 'vitest';
import { getSnoozePresets, localeWeekend } from './snooze-times';
import { formatFromNow, formatWhen } from './time-format';

const at = (year: number, month: number, day: number, hour = 0, minute = 0) => new Date(year, month - 1, day, hour, minute);

const SAT_SUN = [6, 0];
const FRI_SAT = [5, 6];

const summarize = (now: Date, weekend = SAT_SUN) =>
  Object.fromEntries(getSnoozePresets(now, weekend).map((preset) => [preset.id, preset.at.getTime()]));

describe('getSnoozePresets', () => {
  it('on a Wednesday morning offers every preset at sensible times', () => {
    expect(summarize(at(2026, 11, 25, 10, 20))).toEqual({
      'later-today': at(2026, 11, 25, 13).getTime(),
      tomorrow: at(2026, 11, 26, 8).getTime(),
      weekend: at(2026, 11, 28, 8).getTime(),
      'next-week': at(2026, 11, 30, 8).getTime(),
    });
  });

  it('drops later today when three hours ahead is already tomorrow', () => {
    const presets = summarize(at(2026, 11, 25, 22, 30));
    expect(presets['later-today']).toBeUndefined();
    expect(presets.tomorrow).toBe(at(2026, 11, 26, 8).getTime());
  });

  it('does not offer a weekend preset that duplicates tomorrow on a Friday', () => {
    const presets = summarize(at(2026, 11, 27, 9));
    expect(presets.tomorrow).toBe(at(2026, 11, 28, 8).getTime());
    expect(presets.weekend).toBeUndefined();
    expect(presets['next-week']).toBe(at(2026, 11, 30, 8).getTime());
  });

  it('collapses the weekend and next week presets into tomorrow when they would repeat it', () => {
    expect(summarize(at(2026, 11, 28, 10)).weekend).toBeUndefined();
    const sunday = summarize(at(2026, 11, 29, 10));
    expect(sunday.weekend).toBeUndefined();
    expect(sunday.tomorrow).toBe(at(2026, 11, 30, 8).getTime());
    expect(sunday['next-week']).toBeUndefined();
  });

  it('on Monday offers next Monday as next week', () => {
    expect(summarize(at(2026, 11, 30, 9))['next-week']).toBe(at(2026, 12, 7, 8).getTime());
  });

  it('only returns times strictly in the future, without repeated ids or repeated times', () => {
    for (let day = 1; day <= 14; day++) {
      for (const hour of [0, 7, 8, 12, 23]) {
        const now = at(2026, 12, day, hour, 59);
        const presets = getSnoozePresets(now, SAT_SUN);
        const times = presets.map((preset) => preset.at.getTime());
        expect(times.every((time) => time > now.getTime())).toBe(true);
        expect(new Set(presets.map((preset) => preset.id)).size).toBe(presets.length);
        expect(new Set(times).size).toBe(times.length);
      }
    }
  });

  it('crosses month and year boundaries', () => {
    expect(summarize(at(2026, 12, 31, 20)).tomorrow).toBe(at(2027, 1, 1, 8).getTime());
  });

  it('offers a weekend morning when the weekend has started but its next day is still ahead', () => {
    expect(summarize(at(2026, 11, 28, 7)).weekend).toBe(at(2026, 11, 28, 8).getTime());
  });

  it('follows a Friday and Saturday weekend', () => {
    expect(summarize(at(2026, 11, 25, 10), FRI_SAT)).toEqual({
      'later-today': at(2026, 11, 25, 13).getTime(),
      tomorrow: at(2026, 11, 26, 8).getTime(),
      weekend: at(2026, 11, 27, 8).getTime(),
      'next-week': at(2026, 11, 29, 8).getTime(),
    });
  });

  it('keeps 8 am local across a daylight saving change', () => {
    vi.stubEnv('TZ', 'America/New_York');
    const presets = summarize(at(2026, 10, 31, 22));
    expect(presets.tomorrow).toBe(at(2026, 11, 1, 8).getTime());
    expect(presets['next-week']).toBe(at(2026, 11, 2, 8).getTime());
  });
});

describe('localeWeekend', () => {
  it('reads the weekend from the locale and falls back to Saturday and Sunday', () => {
    expect(localeWeekend('en-GB')).toStrictEqual([6, 0]);
    expect(localeWeekend('ar-EG')).toStrictEqual([5, 6]);
    expect(localeWeekend('not a locale')).toStrictEqual([6, 0]);
  });
});

describe('time formatting', () => {
  it('formats with the requested locale instead of a fixed English pattern', () => {
    const value = new Date(2026, 10, 27, 15, 5);
    const spaced = (text: string): string => text.replace(/\s/g, ' ');
    expect(spaced(formatWhen(value, 'en-US'))).toBe('Fri, Nov 27, 3:05 PM');
    expect(formatWhen(value, 'de-DE')).toContain('15:05');
    expect(formatWhen(value, 'de-DE')).not.toContain('PM');
  });

  it('picks the largest whole unit for relative times', () => {
    const now = new Date(2026, 10, 27, 12).getTime();
    expect(formatFromNow(now - 3 * 24 * 60 * 60 * 1000, now, 'en')).toBe('3 days ago');
    expect(formatFromNow(now + 2 * 60 * 60 * 1000, now, 'en')).toBe('in 2 hours');
    expect(formatFromNow(now, now, 'en')).toBe('this minute');
    expect(formatFromNow(now - 24 * 60 * 60 * 1000, now, 'fr')).toBe('hier');
  });
});
