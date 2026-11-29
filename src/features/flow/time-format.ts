const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const MS_PER_DAY = 24 * MS_PER_HOUR;

const RELATIVE_UNITS: { unit: Intl.RelativeTimeFormatUnit; ms: number }[] = [
  { unit: 'year', ms: 365 * MS_PER_DAY },
  { unit: 'month', ms: 30 * MS_PER_DAY },
  { unit: 'week', ms: 7 * MS_PER_DAY },
  { unit: 'day', ms: MS_PER_DAY },
  { unit: 'hour', ms: MS_PER_HOUR },
  { unit: 'minute', ms: MS_PER_MINUTE },
];

const WHEN_FORMAT: Intl.DateTimeFormatOptions = {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
};

export const formatWhen = (value: Date | number, locale?: string): string =>
  new Intl.DateTimeFormat(locale, WHEN_FORMAT).format(value);

const snapToFinerUnit = (distance: number, index: number): number => {
  const finer = RELATIVE_UNITS[index + 1];
  return finer ? Math.round(distance / finer.ms) * finer.ms : distance;
};

const largestReachedUnit = (distance: number) =>
  RELATIVE_UNITS.find((item, index) => snapToFinerUnit(distance, index) >= item.ms) ?? RELATIVE_UNITS[RELATIVE_UNITS.length - 1];

export const formatFromNow = (value: Date | number, now: number = Date.now(), locale?: string): string => {
  const diff = new Date(value).getTime() - now;
  const { unit, ms } = largestReachedUnit(Math.abs(diff));
  return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(Math.round(diff / ms), unit);
};
