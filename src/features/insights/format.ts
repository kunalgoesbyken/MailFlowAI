export const HOURS_PER_DAY = 24;
const MINUTE_MS = 60 * 1000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = HOURS_PER_DAY * HOUR_MS;
const COMPACT_FROM = 10_000;

const countFormat = new Intl.NumberFormat();
const compactFormat = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });
const hourFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric' });
const dayFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const stampFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export const formatCount = (value: number): string => countFormat.format(value);

export const formatAxis = (value: number): string =>
  value >= COMPACT_FROM ? compactFormat.format(value) : countFormat.format(value);

const plural = (value: number, unit: string): string => `${value} ${unit}${value === 1 ? '' : 's'}`;

export const formatDuration = (ms: number): string => {
  if (ms < HOUR_MS) return plural(Math.max(1, Math.round(ms / MINUTE_MS)), 'minute');
  if (ms < DAY_MS) return plural(Math.round(ms / HOUR_MS), 'hour');
  return plural(Math.round(ms / DAY_MS), 'day');
};

export const formatHour = (hour: number): string => hourFormat.format(new Date(2000, 0, 1, hour));

export const formatHourRange = (hour: number): string => `${formatHour(hour)} to ${formatHour((hour + 1) % HOURS_PER_DAY)}`;

export const formatDay = (ms: number): string => dayFormat.format(ms);

export const formatWeekday = (ms: number): string => weekdayFormat.format(ms);

export const formatStamp = (ms: number): string => stampFormat.format(ms);
