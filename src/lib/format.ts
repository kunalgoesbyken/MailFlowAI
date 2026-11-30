import { DAY_MS, HOUR_MS, MINUTE_MS } from './time';

type DateInput = Date | number | string;
type DateTimeStyle = 'long' | 'medium';

const BYTE_STEP = 1000;
const BYTE_UNITS = ['B', 'kB', 'MB', 'GB'];

const RELATIVE_UNITS: { unit: Intl.RelativeTimeFormatUnit; ms: number }[] = [
  { unit: 'year', ms: 365 * DAY_MS },
  { unit: 'month', ms: 30 * DAY_MS },
  { unit: 'week', ms: 7 * DAY_MS },
  { unit: 'day', ms: DAY_MS },
  { unit: 'hour', ms: HOUR_MS },
  { unit: 'minute', ms: MINUTE_MS },
];

const countFormat = new Intl.NumberFormat();
const wholeNumberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const oneDecimalFormat = new Intl.NumberFormat(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const relativeFormat = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

const timeFormat = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });
const shortDateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const dayFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const numericDateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'short' });
const whenFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});
const dateTimeFormats: Record<DateTimeStyle, Intl.DateTimeFormat> = {
  long: new Intl.DateTimeFormat(undefined, { dateStyle: 'long', timeStyle: 'short' }),
  medium: new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }),
};

export const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

const validDate = (value: DateInput): Date | null => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const dateFormatter =
  (format: Intl.DateTimeFormat) =>
  (value: DateInput): string => {
    const date = validDate(value);
    return date ? format.format(date) : '';
  };

const isSameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export const formatCount = (value: number): string => countFormat.format(value);

export const formatTime = dateFormatter(timeFormat);

export const formatShortDate = dateFormatter(shortDateFormat);

export const formatDay = dateFormatter(dayFormat);

export const formatWhen = dateFormatter(whenFormat);

export const formatDateTime = (value: DateInput, style: DateTimeStyle = 'long'): string =>
  dateFormatter(dateTimeFormats[style])(value);

export const formatDate = (value: DateInput, now: Date = new Date()): string => {
  const date = validDate(value);
  if (!date) return '';
  if (isSameDay(date, now)) return timeFormat.format(date);
  return (date.getFullYear() === now.getFullYear() ? shortDateFormat : numericDateFormat).format(date);
};

const snapToFinerUnit = (distance: number, index: number): number => {
  const finer = RELATIVE_UNITS[index + 1];
  return finer ? Math.round(distance / finer.ms) * finer.ms : distance;
};

const largestReachedUnit = (distance: number) =>
  RELATIVE_UNITS.find((item, index) => snapToFinerUnit(distance, index) >= item.ms) ?? RELATIVE_UNITS[RELATIVE_UNITS.length - 1];

export const formatFromNow = (value: Date | number, now: number = Date.now()): string => {
  const diff = new Date(value).getTime() - now;
  const { unit, ms } = largestReachedUnit(Math.abs(diff));
  return relativeFormat.format(Math.round(diff / ms), unit);
};

export const formatBytes = (bytes: number): string => {
  let value = bytes;
  let unit = 0;
  while (value >= BYTE_STEP && unit < BYTE_UNITS.length - 1) {
    value /= BYTE_STEP;
    unit++;
  }
  const format = unit === 0 ? wholeNumberFormat : oneDecimalFormat;
  return `${format.format(value)} ${BYTE_UNITS[unit]}`;
};
