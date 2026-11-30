import { DAY_MS } from '@/lib/time';
import { formatDate, formatFromNow } from '@/lib/format';

const RELATIVE_DAYS = 7;

export const formatEmailAge = (date: string, now: number = Date.now()): string => {
  const time = new Date(date).getTime();
  if (Number.isNaN(time)) return '';
  return now - time < RELATIVE_DAYS * DAY_MS ? formatFromNow(time, now) : formatDate(time, new Date(now));
};
