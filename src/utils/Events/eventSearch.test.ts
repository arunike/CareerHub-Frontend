import { describe, expect, it } from 'vitest';

import type { Event } from '../../types';
import { filterEventsBySearch, matchesEventSearch } from './eventSearch';

const event = (overrides: Partial<Event>): Event => ({
  id: 1,
  name: 'Phone screen',
  date: '2026-07-01',
  start_time: '09:00:00',
  end_time: '10:00:00',
  timezone: 'America/Los_Angeles',
  location_type: 'virtual',
  is_recurring: false,
  reminder_minutes: 0,
  created_at: '2026-06-01T00:00:00Z',
  updated_at: '2026-06-01T00:00:00Z',
  ...overrides,
});

describe('matchesEventSearch', () => {
  it('matches the name whatever the case', () => {
    expect(matchesEventSearch(event({}), 'PHONE')).toBe(true);
    expect(matchesEventSearch(event({}), 'onsite')).toBe(false);
  });

  it('matches the fields the server searches too', () => {
    expect(matchesEventSearch(event({ notes: 'Bring the portfolio' }), 'portfolio')).toBe(true);
    expect(
      matchesEventSearch(event({ location: 'Mountain View, CA, United States' }), 'mountain')
    ).toBe(true);
    expect(
      matchesEventSearch(
        event({ category_details: { id: 2, name: 'Alpha', color: '#fff' } }),
        'alpha'
      )
    ).toBe(true);
  });

  it('matches the linked application, by company and by role', () => {
    const linked = event({
      application_details: {
        id: 9,
        company: 'Google',
        role: 'Software Engineer',
        status: 'APPLIED',
      },
    });

    expect(matchesEventSearch(linked, 'google')).toBe(true);
    expect(matchesEventSearch(linked, 'software engineer')).toBe(true);
  });

  it('matches everything when the term is blank or only spaces', () => {
    expect(matchesEventSearch(event({}), '')).toBe(true);
    expect(matchesEventSearch(event({}), '   ')).toBe(true);
  });
});

describe('filterEventsBySearch', () => {
  it('returns the same array when there is nothing to search for', () => {
    const rows = [event({ id: 1 }), event({ id: 2 })];

    expect(filterEventsBySearch(rows, ' ')).toBe(rows);
  });

  it('keeps only the matching rows', () => {
    const rows = [event({ id: 1, name: 'Phone screen' }), event({ id: 2, name: 'Onsite loop' })];

    expect(filterEventsBySearch(rows, 'loop').map((row) => row.id)).toEqual([2]);
  });
});
