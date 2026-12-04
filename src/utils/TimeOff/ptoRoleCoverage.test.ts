import { describe, expect, it } from 'vitest';

import {
  roleCoverageGap,
  roleCoversDay,
  roleCoversEveryDay,
  roleIdsRunningOn,
} from './ptoRoleCoverage';

const current = {
  id: 1,
  label: 'Google · Software Engineer',
  startDate: '2026-07-01',
  endDate: null,
};
const past = {
  id: 2,
  label: 'Netflix · Software Engineer II',
  startDate: '2025-07-01',
  endDate: '2026-11-01',
};

describe('roleCoversDay', () => {
  it('covers a day inside the job', () => {
    expect(roleCoversDay(past, '2026-10-01')).toBe(true);
  });

  it('does not cover a day after the last day', () => {
    expect(roleCoversDay(past, '2026-11-02')).toBe(false);
  });

  it('covers the first and the last day themselves', () => {
    expect(roleCoversDay(past, '2025-07-01')).toBe(true);
    expect(roleCoversDay(past, '2026-11-01')).toBe(true);
  });

  it('does not cover a day before the job started', () => {
    expect(roleCoversDay(past, '2025-06-30')).toBe(false);
  });

  it('treats a role with no end date as still running', () => {
    expect(roleCoversDay(current, '2099-01-01')).toBe(true);
  });
});

describe('roleCoversEveryDay', () => {
  const trip = ['2026-10-30', '2026-10-31', '2026-11-01'];

  it('allows a role that was held for the whole span', () => {
    expect(roleCoversEveryDay(past, trip)).toBe(true);
  });

  it('refuses a role that ended partway through, because one set is written to every day', () => {
    expect(roleCoversEveryDay(past, [...trip, '2026-11-02'])).toBe(false);
  });

  it('refuses a role that was over before the span began', () => {
    expect(roleCoversEveryDay(past, ['2026-12-01'])).toBe(false);
  });

  it('allows anything when no dates are in play yet', () => {
    expect(roleCoversEveryDay(past, [])).toBe(true);
  });
});

describe('roleCoverageGap', () => {
  it('says nothing when the role covers the span', () => {
    expect(roleCoverageGap(past, ['2026-10-01'])).toBeNull();
  });

  it('names the leaving date when the span runs past it', () => {
    expect(roleCoverageGap(past, ['2026-11-10', '2026-11-11'])).toBe('left Nov 1 2026');
  });

  it('names the start date when the span is before it', () => {
    expect(roleCoverageGap(current, ['2026-06-01'])).toBe('started Jul 1 2026');
  });
});

describe('roleIdsRunningOn', () => {
  const roles = [current, past];

  it('answers with every role running that day, since concurrent jobs both spend it', () => {
    expect(roleIdsRunningOn(roles, '2026-08-01')).toEqual([1, 2]);
  });

  it('drops the one that had already ended', () => {
    expect(roleIdsRunningOn(roles, '2026-12-01')).toEqual([1]);
  });

  it('answers with nothing when there is no date yet', () => {
    expect(roleIdsRunningOn(roles, null)).toEqual([]);
  });
});
