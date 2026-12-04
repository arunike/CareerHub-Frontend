import { describe, expect, it } from 'vitest';

import type { Event, Holiday } from '../../types';
import {
  CALENDAR_SEARCH_LIMIT,
  calendarSearchResults,
  groupCalendarSearchResults,
} from './calendarSearchResults';

const event = (overrides: Partial<Event>): Event => ({
  id: 1,
  name: 'Phone screen',
  date: '2026-12-04',
  start_time: '09:00:00',
  end_time: '10:00:00',
  timezone: 'America/Los_Angeles',
  location_type: 'virtual',
  is_recurring: false,
  reminder_minutes: 0,
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
  ...overrides,
});

const holiday = (overrides: Partial<Holiday>): Holiday => ({
  id: 1,
  date: '2026-12-25',
  description: 'A day off',
  is_recurring: false,
  ...overrides,
});

describe('calendarSearchResults', () => {
  it('returns nothing until something is typed', () => {
    expect(calendarSearchResults([event({})], [], [], '')).toEqual([]);
    expect(calendarSearchResults([event({})], [], [], '  ')).toEqual([]);
  });

  it('finds a match outside the month on screen, which is the whole point', () => {
    const otherMonth = event({
      id: 2,
      name: 'Kickoff',
      date: '2026-07-01',
      location: 'Seattle, WA, United States',
    });
    const onScreen = event({ id: 3, name: 'Phone screen', date: '2026-10-01' });

    const found = calendarSearchResults([onScreen, otherMonth], [], [], 'seattle');

    expect(found.map((row) => row.date)).toEqual(['2026-07-01']);
  });

  it('searches events and both kinds of holiday together, oldest first', () => {
    const found = calendarSearchResults(
      [event({ id: 1, name: 'Review break', date: '2026-12-10' })],
      [holiday({ id: 2, description: 'Summer break', date: '2026-07-01' })],
      [holiday({ id: 3, description: 'Winter break', date: '2026-12-25' })],
      'break'
    );

    expect(found.map((row) => row.date)).toEqual(['2026-07-01', '2026-12-10', '2026-12-25']);
  });

  it('leaves out an observed day the user switched off', () => {
    const found = calendarSearchResults(
      [],
      [],
      [holiday({ id: 4, description: 'Winter break', is_ignored: true })],
      'winter'
    );

    expect(found).toEqual([]);
  });

  it('describes an event with its time and place, and a day off with its kind', () => {
    const [match] = calendarSearchResults(
      [event({ name: 'Onsite loop', location: 'Mountain View, CA, United States' })],
      [],
      [],
      'onsite'
    );

    expect(match.detail).toBe('09:00 to 10:00 · Mountain View, CA, United States');

    const [off] = calendarSearchResults(
      [],
      [holiday({ description: 'Summer break' })],
      [],
      'summer'
    );

    expect(off.detail).toBe('Time off');
  });

  it('caps the list rather than returning hundreds of rows', () => {
    const many = Array.from({ length: CALENDAR_SEARCH_LIMIT + 10 }, (_, index) =>
      event({
        id: index + 1,
        name: 'Standup',
        date: `2026-12-${String((index % 28) + 1).padStart(2, '0')}`,
      })
    );

    expect(calendarSearchResults(many, [], [], 'standup')).toHaveLength(CALENDAR_SEARCH_LIMIT);
  });
});

describe('groupCalendarSearchResults', () => {
  it('puts the rows that share a day under one heading, in order', () => {
    const results = calendarSearchResults(
      [
        event({ id: 1, name: 'Standup A', date: '2026-12-04' }),
        event({ id: 2, name: 'Standup B', date: '2026-12-04' }),
        event({ id: 3, name: 'Standup C', date: '2026-12-05' }),
      ],
      [],
      [],
      'standup'
    );

    const groups = groupCalendarSearchResults(results);

    expect(groups.map((group) => group.date)).toEqual(['2026-12-04', '2026-12-05']);
    expect(groups[0].results).toHaveLength(2);
  });

  it('is empty when nothing matched', () => {
    expect(groupCalendarSearchResults([])).toEqual([]);
  });
});
