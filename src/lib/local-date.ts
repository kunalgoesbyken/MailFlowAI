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
