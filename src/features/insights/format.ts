import { formatCount } from '@/lib/format';
import { DAY_MS, HOUR_MS, MINUTE_MS } from '@/lib/time';

export const HOURS_PER_DAY = 24;
const COMPACT_FROM = 10_000;

const compactFormat = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });
const hourFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric' });
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

export const formatAxis = (value: number): string =>
  value >= COMPACT_FROM ? compactFormat.format(value) : formatCount(value);

const unitFormat = (unit: 'minute' | 'hour' | 'day') => new Intl.NumberFormat(undefined, { style: 'unit', unit, unitDisplay: 'long' });

const minuteFormat = unitFormat('minute');
const hourUnitFormat = unitFormat('hour');
const dayUnitFormat = unitFormat('day');

export const formatDuration = (ms: number): string => {
  if (ms < HOUR_MS) return minuteFormat.format(Math.max(1, Math.round(ms / MINUTE_MS)));
  if (ms < DAY_MS) return hourUnitFormat.format(Math.round(ms / HOUR_MS));
  return dayUnitFormat.format(Math.round(ms / DAY_MS));
};

export const formatHour = (hour: number): string => hourFormat.format(new Date(2000, 0, 1, hour));

export const formatHourRange = (hour: number): string => `${formatHour(hour)} to ${formatHour((hour + 1) % HOURS_PER_DAY)}`;

export const formatWeekday = (ms: number): string => weekdayFormat.format(ms);
