import { describe, expect, it } from 'vitest';

import type { Holiday } from '../../types';
import { holidayDayTotal, observedInEffect } from './holidayTotals';

const day = (overrides: Partial<Holiday>): Holiday => ({
  id: 1,
  date: '2026-07-01',
  description: 'A day off',
  is_recurring: false,
  ...overrides,
});

describe('observedInEffect', () => {
  it('drops the days switched off and keeps the rest', () => {
    const rows = [
      day({ id: 1, description: 'Kept' }),
      day({ id: 2, description: 'Switched off', is_ignored: true }),
      day({ id: 3, description: 'Flag absent' }),
    ];

    expect(observedInEffect(rows).map((row) => row.id)).toEqual([1, 3]);
  });

  it('treats a missing flag as observed, since the API only sets it when true', () => {
    expect(observedInEffect([day({ is_ignored: undefined })])).toHaveLength(1);
  });
});

describe('holidayDayTotal', () => {
  it('adds the custom days to the observed days still in effect', () => {
    const custom = [day({ id: 1 }), day({ id: 2, date: '2026-07-02' })];
    const observed = [
      day({ id: 3, date: '2026-10-01' }),
      day({ id: 4, date: '2026-11-01', is_ignored: true }),
    ];

    expect(holidayDayTotal(custom, observed)).toBe(3);
  });

  it('counts each day of a run, because time off is stored a row per day', () => {
    const run = ['2026-07-01', '2026-07-02', '2026-07-03'].map((date, index) =>
      day({ id: index + 1, date, group_id: 'trip' })
    );

    expect(holidayDayTotal(run, [])).toBe(3);
  });

  it('is zero when nothing is loaded yet', () => {
    expect(holidayDayTotal([], [])).toBe(0);
  });
});
