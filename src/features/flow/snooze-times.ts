import { addLocalDays } from '@/lib/local-date';

type SnoozePreset = {
  id: 'later-today' | 'tomorrow' | 'weekend' | 'next-week';
  label: string;
  at: Date;
};

const MORNING_HOUR = 8;
const LATER_TODAY_HOURS = 3;
const DAYS_IN_WEEK = 7;
const ISO_SUNDAY = 7;
const FALLBACK_WEEKEND = [6, 0];
const MS_PER_HOUR = 60 * 60 * 1000;

type IntlWeekInfo = { weekend: number[] };
type LocaleWithWeekInfo = Intl.Locale & { getWeekInfo?: () => IntlWeekInfo; weekInfo?: IntlWeekInfo };

export const localeWeekend = (locale: string = Intl.DateTimeFormat().resolvedOptions().locale): number[] => {
  try {
    const intlLocale = new Intl.Locale(locale) as LocaleWithWeekInfo;
    const info = intlLocale.getWeekInfo?.() ?? intlLocale.weekInfo;
    return info?.weekend.length ? info.weekend.map((day) => day % ISO_SUNDAY) : FALLBACK_WEEKEND;
  } catch {
    return FALLBACK_WEEKEND;
  }
};

const morningOf = (day: Date): Date => {
  const morning = new Date(day);
  morning.setHours(MORNING_HOUR, 0, 0, 0);
  return morning;
};

const isSameDay = (a: Date, b: Date): boolean => a.toDateString() === b.toDateString();

const firstMorning = (now: Date, fromOffset: number, accepts: (day: Date) => boolean): Date | null => {
  for (let offset = fromOffset; offset <= fromOffset + DAYS_IN_WEEK; offset += 1) {
    const candidate = morningOf(addLocalDays(now, offset));
    if (accepts(candidate) && candidate > now) return candidate;
  }
  return null;
};

export const getSnoozePresets = (now: Date = new Date(), weekend: number[] = localeWeekend()): SnoozePreset[] => {
  const isWeekend = (day: Date): boolean => weekend.includes(day.getDay());
  const startsWorkWeek = (day: Date): boolean => !isWeekend(day) && isWeekend(addLocalDays(day, -1));

  const tomorrow = morningOf(addLocalDays(now, 1));
  const laterToday = new Date(now.getTime() + LATER_TODAY_HOURS * MS_PER_HOUR);
  laterToday.setMinutes(0, 0, 0);
  const upcomingWeekend = firstMorning(now, 0, isWeekend);
  const isTodayOrTomorrow = (day: Date): boolean => isSameDay(day, now) || isSameDay(day, addLocalDays(now, 1));
  const weekendMorning = upcomingWeekend && (!isWeekend(now) || isTodayOrTomorrow(upcomingWeekend)) ? upcomingWeekend : null;
  const nextWeek = firstMorning(now, 1, startsWorkWeek);

  const presets: SnoozePreset[] = [];
  if (isSameDay(laterToday, now)) {
    presets.push({ id: 'later-today', label: 'Later today', at: laterToday });
  }
  presets.push({ id: 'tomorrow', label: 'Tomorrow', at: tomorrow });
  if (weekendMorning && !isSameDay(weekendMorning, tomorrow)) {
    presets.push({ id: 'weekend', label: 'This weekend', at: weekendMorning });
  }
  if (nextWeek && !isSameDay(nextWeek, tomorrow)) {
    presets.push({ id: 'next-week', label: 'Next week', at: nextWeek });
  }
  return presets;
};
