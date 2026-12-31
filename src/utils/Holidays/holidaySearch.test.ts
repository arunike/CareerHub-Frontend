import { describe, expect, it } from 'vitest';

import type { Holiday } from '../../types';
import { filterHolidaysBySearch, matchesHolidaySearch } from './holidaySearch';

const day = (overrides: Partial<Holiday>): Holiday => ({
  id: 1,
  date: '2026-07-01',
  description: 'A day off',
  is_recurring: false,
  ...overrides,
});

describe('matchesHolidaySearch', () => {
  it('matches the description whatever the case', () => {
    expect(matchesHolidaySearch(day({ description: 'Closure A' }), 'CLOSURE')).toBe(true);
    expect(matchesHolidaySearch(day({ description: 'Closure A' }), 'shutdown')).toBe(false);
  });

  it('matches the tab a day sits in', () => {
    expect(matchesHolidaySearch(day({ tab_name: 'Company closure' }), 'closure')).toBe(true);
  });

  it('matches the stored date, so a known day can be typed in', () => {
    expect(matchesHolidaySearch(day({ date: '2026-10-01' }), '2026-10')).toBe(true);
  });

  it('matches everything when the term is blank or only spaces', () => {
    expect(matchesHolidaySearch(day({}), '')).toBe(true);
    expect(matchesHolidaySearch(day({}), '   ')).toBe(true);
  });
});

describe('filterHolidaysBySearch', () => {
  it('returns the same array when there is nothing to search for', () => {
    const rows = [day({ id: 1 }), day({ id: 2 })];

    expect(filterHolidaysBySearch(rows, '  ')).toBe(rows);
  });

  it('keeps only the matching rows', () => {
    const rows = [
      day({ id: 1, description: 'Closure A' }),
      day({ id: 2, description: 'Shutdown B' }),
    ];

    expect(filterHolidaysBySearch(rows, 'shutdown').map((row) => row.id)).toEqual([2]);
  });
});
