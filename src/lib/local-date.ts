export const addLocalDays = (from: Date | number, days: number): Date => {
  const date = new Date(from);
  date.setDate(date.getDate() + days);
  return date;
};
