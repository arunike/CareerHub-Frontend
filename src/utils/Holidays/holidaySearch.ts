import type { Holiday } from '../../types';

// The list is already in the browser, so this filters in place rather than refetching.
export const matchesHolidaySearch = (holiday: Holiday, term: string) => {
  const needle = term.trim().toLowerCase();
  if (!needle) return true;
  return [holiday.description, holiday.tab_name, holiday.date].some((field) =>
    (field || '').toLowerCase().includes(needle)
  );
};

export const filterHolidaysBySearch = (holidays: Holiday[], term: string) =>
  term.trim() ? holidays.filter((holiday) => matchesHolidaySearch(holiday, term)) : holidays;
