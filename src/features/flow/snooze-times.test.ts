import { describe, expect, it } from 'vitest';
import { getSnoozePresets } from './snooze-times';

const at = (year: number, month: number, day: number, hour = 0, minute = 0) => new Date(year, month - 1, day, hour, minute);

const summarize = (now: Date) =>
  Object.fromEntries(getSnoozePresets(now).map((preset) => [preset.id, preset.at.getTime()]));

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
        const presets = getSnoozePresets(now);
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
});
