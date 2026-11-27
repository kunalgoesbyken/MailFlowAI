import dayjs, { type Dayjs } from 'dayjs';

export type SnoozePreset = {
  id: 'later-today' | 'tomorrow' | 'weekend' | 'next-week';
  label: string;
  at: Date;
};

const MORNING_HOUR = 8;
const LATER_TODAY_HOURS = 3;
const WEEKEND_DAYS = [6, 0];
const WEEK_START_DAY = 1;
const DAYS_IN_WEEK = 7;

const atMorning = (day: Dayjs): Dayjs => day.hour(MORNING_HOUR).minute(0).second(0).millisecond(0);

const firstMorningOn = (now: Dayjs, weekdays: number[], fromOffset: number): Dayjs | null => {
  for (let offset = fromOffset; offset <= fromOffset + DAYS_IN_WEEK; offset += 1) {
    const candidate = atMorning(now.add(offset, 'day'));
    if (weekdays.includes(candidate.day()) && candidate.isAfter(now)) return candidate;
  }
  return null;
};

export const getSnoozePresets = (nowDate: Date = new Date()): SnoozePreset[] => {
  const now = dayjs(nowDate);
  const tomorrow = atMorning(now.add(1, 'day'));
  const laterToday = now.add(LATER_TODAY_HOURS, 'hour').startOf('hour');
  const upcomingWeekend = firstMorningOn(now, WEEKEND_DAYS, 0);
  const weekend =
    upcomingWeekend && (!WEEKEND_DAYS.includes(now.day()) || upcomingWeekend.diff(now, 'day') <= 1) ? upcomingWeekend : null;
  const nextWeek = firstMorningOn(now, [WEEK_START_DAY], 1);

  const presets: SnoozePreset[] = [];
  if (laterToday.isSame(now, 'day')) {
    presets.push({ id: 'later-today', label: 'Later today', at: laterToday.toDate() });
  }
  presets.push({ id: 'tomorrow', label: 'Tomorrow', at: tomorrow.toDate() });
  if (weekend && !weekend.isSame(tomorrow, 'day')) {
    presets.push({ id: 'weekend', label: 'This weekend', at: weekend.toDate() });
  }
  if (nextWeek && !nextWeek.isSame(tomorrow, 'day')) {
    presets.push({ id: 'next-week', label: 'Next week', at: nextWeek.toDate() });
  }
  return presets;
};

export const formatWhen = (value: Date | number): string => dayjs(value).format('ddd, MMM D, h:mm A');
