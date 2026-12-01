import { parseDateOnlyLocal } from './dateOnly';

export type DateSelector<T> = keyof T | ((item: T) => string | null | undefined);

const resolveYear = <T extends Record<string, any>>(
  item: T,
  dateField: DateSelector<T>
): number | null => {
  const dateValue =
    typeof dateField === 'function' ? dateField(item) : (item[dateField] as string | undefined);
  if (!dateValue) return null;
  const year = parseDateOnlyLocal(dateValue)?.getFullYear();
  return year != null && !isNaN(year) ? year : null;
};

export const getAvailableYears = <T extends Record<string, any>>(
  items: T[],
  dateField: DateSelector<T>
): number[] => {
  const years = items
    .map((item) => resolveYear(item, dateField))
    .filter((year): year is number => year !== null);

  return [...new Set(years)].sort((a, b) => b - a);
};

export const filterByYear = <T extends Record<string, any>>(
  items: T[],
  year: number | 'all',
  dateField: DateSelector<T>
): T[] => {
  if (year === 'all') return items;
  return items.filter((item) => resolveYear(item, dateField) === year);
};

export const getCurrentYear = (): number => {
  return new Date().getFullYear();
};

export type YearSelection = number | 'all';

// Saved in place of the year itself, so a filter left on this year moves on with the calendar.
const CURRENT_YEAR_TOKEN = 'current';

export const yearSelectionToStored = (
  value: YearSelection,
  currentYear = getCurrentYear()
): string => (value === currentYear ? CURRENT_YEAR_TOKEN : String(value));

// A bare year equal to this one was saved before the token existed, and reads as following the calendar.
export const yearSelectionFromStored = (
  raw: string,
  fallback: YearSelection,
  currentYear = getCurrentYear()
): YearSelection => {
  if (raw === 'all') return 'all';
  if (raw === CURRENT_YEAR_TOKEN) return currentYear;
  const year = Number(raw);
  return Number.isInteger(year) && year > 0 ? year : fallback;
};
