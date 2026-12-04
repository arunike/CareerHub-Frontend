import type { Event, Holiday } from '../../types';
import { matchesEventSearch } from '../Events/eventSearch';
import { matchesHolidaySearch } from '../Holidays/holidaySearch';

export type CalendarSearchResult = {
  key: string;
  date: string;
  title: string;
  // The line under the title: a time, a place, or what kind of day off it is.
  detail: string;
} & ({ kind: 'event'; event: Event } | { kind: 'holiday'; holiday: Holiday });

export type CalendarSearchGroup = { date: string; results: CalendarSearchResult[] };

// Past the cap the list stops being scannable, and the term is the thing to narrow.
export const CALENDAR_SEARCH_LIMIT = 50;

const timeLabel = (event: Event) => {
  const start = (event.start_time || '').slice(0, 5);
  const end = (event.end_time || '').slice(0, 5);
  if (!start) return '';
  return end ? `${start} to ${end}` : start;
};

const eventDetail = (event: Event) =>
  [timeLabel(event), event.location, event.application_details?.company]
    .filter(Boolean)
    .join(' · ');

const holidayDetail = (holiday: Holiday) =>
  holiday.holiday_type === 'observed' || holiday.holiday_type === 'observed_native'
    ? 'Observed'
    : holiday.tab_name || 'Time off';

// Every match in the data the calendar holds, not only the range on screen.
export const calendarSearchResults = (
  events: Event[],
  customHolidays: Holiday[],
  observedHolidays: Holiday[],
  term: string
): CalendarSearchResult[] => {
  if (!term.trim()) return [];

  const results: CalendarSearchResult[] = [];

  events.forEach((event) => {
    if (!matchesEventSearch(event, term)) return;
    results.push({
      key: `event-${event.id}-${event.date}`,
      date: event.date,
      title: event.name,
      detail: eventDetail(event),
      kind: 'event',
      event,
    });
  });

  [...customHolidays, ...observedHolidays].forEach((holiday) => {
    if (holiday.is_ignored) return;
    if (!matchesHolidaySearch(holiday, term)) return;
    results.push({
      key: `holiday-${holiday.holiday_type ?? 'custom'}-${holiday.id}-${holiday.date}`,
      date: holiday.date,
      title: holiday.description,
      detail: holidayDetail(holiday),
      kind: 'holiday',
      holiday,
    });
  });

  results.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
  return results.slice(0, CALENDAR_SEARCH_LIMIT);
};

// Grouped by day, because a date heading read once beats repeating it on every row.
export const groupCalendarSearchResults = (
  results: CalendarSearchResult[]
): CalendarSearchGroup[] => {
  const groups: CalendarSearchGroup[] = [];
  results.forEach((result) => {
    const last = groups[groups.length - 1];
    if (last && last.date === result.date) last.results.push(result);
    else groups.push({ date: result.date, results: [result] });
  });
  return groups;
};
