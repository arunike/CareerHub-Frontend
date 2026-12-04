import type { Event } from '../../types';

// The same fields the feed searches server-side, so switching view does not change what matches.
export const matchesEventSearch = (event: Event, term: string) => {
  const needle = term.trim().toLowerCase();
  if (!needle) return true;
  return [
    event.name,
    event.notes,
    event.location,
    event.category_details?.name,
    event.application_details?.company,
    event.application_details?.role,
  ].some((field) => (field || '').toLowerCase().includes(needle));
};

export const filterEventsBySearch = (events: Event[], term: string) =>
  term.trim() ? events.filter((event) => matchesEventSearch(event, term)) : events;
