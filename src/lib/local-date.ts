export const addLocalDays = (from: Date | number, days: number): Date => {
  const date = new Date(from);
  date.setDate(date.getDate() + days);
  return date;
};

export const startOfLocalDay = (from: Date | number): Date => {
  const date = new Date(from);
  date.setHours(0, 0, 0, 0);
  return date;
};

const pad = (value: number): string => String(value).padStart(2, '0');

export const localIsoDate = (from: Date | number = new Date()): string => {
  const date = new Date(from);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};
