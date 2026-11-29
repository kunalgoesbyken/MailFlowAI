import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAY_WINDOW_DAYS = 7;
const ELLIPSIS = '...';
const HIGH_SURROGATE_START = 0xd800;
const HIGH_SURROGATE_END = 0xdbff;

const timeFormat = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
const monthDayFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const fullDateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'long', timeStyle: 'short' });
const relativeDayFormat = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const startOfDay = (date: Date): number => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

const capitalize = (text: string): string => text.charAt(0).toLocaleUpperCase() + text.slice(1);

export function formatDate(date: Date, now: Date = new Date()): string {
  const value = new Date(date);
  const daysAgo = Math.round((startOfDay(now) - startOfDay(value)) / DAY_MS);
  if (daysAgo === 0) return timeFormat.format(value);
  if (daysAgo === 1) return capitalize(relativeDayFormat.format(-1, 'day'));
  if (daysAgo > 1 && daysAgo < WEEKDAY_WINDOW_DAYS) return weekdayFormat.format(value);
  return monthDayFormat.format(value);
}

export function formatFullDate(date: Date): string {
  return fullDateFormat.format(new Date(date));
}

export function base64UrlToBytes(str: string): Uint8Array<ArrayBuffer> {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) base64 += '=';
  const decoded = atob(base64);
  const bytes = new Uint8Array(decoded.length);
  for (let i = 0; i < decoded.length; i++) {
    bytes[i] = decoded.charCodeAt(i);
  }
  return bytes;
}

export function base64UrlDecode(str: string): string {
  try {
    return new TextDecoder().decode(base64UrlToBytes(str));
  } catch {
    return str;
  }
}

export function extractEmailAddress(address: string): string {
  if (!address || address.trim() === '') return '';
  const match = address.match(/<(.+?)>/);
  return match ? match[1] : address;
}

export function extractName(address: string): string {
  const match = address.match(/(.+?)\s*<.+?>/);
  return match ? match[1].replace(/^["']|["']$/g, '') : '';
}

const endsWithHighSurrogate = (text: string): boolean => {
  const code = text.charCodeAt(text.length - 1);
  return code >= HIGH_SURROGATE_START && code <= HIGH_SURROGATE_END;
};

export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength);
  return (endsWithHighSurrogate(cut) ? cut.slice(0, -1) : cut) + ELLIPSIS;
}

export function isWithinRange(date: Date, start?: Date, end?: Date): boolean {
  const time = new Date(date).getTime();
  if (start && time < start.getTime()) return false;
  return !(end && time > end.getTime());
}

export function debounce<Args extends unknown[]>(
  func: (...args: Args) => void,
  wait: number
): ((...args: Args) => void) & { cancel: () => void } {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const cancel = () => {
    if (timeoutId !== null) clearTimeout(timeoutId);
    timeoutId = null;
  };

  const debounced = (...args: Args) => {
    cancel();
    timeoutId = setTimeout(() => {
      timeoutId = null;
      func(...args);
    }, wait);
  };

  return Object.assign(debounced, { cancel });
}
