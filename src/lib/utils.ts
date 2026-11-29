import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

const ELLIPSIS = '...';
const HIGH_SURROGATE_START = 0xd800;
const HIGH_SURROGATE_END = 0xdbff;

const timeFormat = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });
const monthDayFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const fullDateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'long', timeStyle: 'short' });
const shortDateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'short' });

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const isSameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export function formatDate(date: Date, now: Date = new Date()): string {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return '';
  if (isSameDay(value, now)) return timeFormat.format(value);
  if (value.getFullYear() === now.getFullYear()) return monthDayFormat.format(value);
  return shortDateFormat.format(value);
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
