import { describe, expect, it } from 'vitest';
import { yearSelectionFromStored, yearSelectionToStored } from './yearFilter';

describe('saved year filter', () => {
  it('saves this year as a token, so it rolls over on the first of January', () => {
    expect(yearSelectionToStored(2026, 2026)).toBe('current');
    expect(yearSelectionFromStored('current', 'all', 2027)).toBe(2027);
  });

  it('keeps a past year and All Years exactly as chosen', () => {
    expect(yearSelectionToStored(2025, 2026)).toBe('2025');
    expect(yearSelectionFromStored('2025', 'all', 2027)).toBe(2025);
    expect(yearSelectionToStored('all', 2026)).toBe('all');
    expect(yearSelectionFromStored('all', 2026, 2026)).toBe('all');
  });

  it('falls back to the default when the saved value is unreadable', () => {
    expect(yearSelectionFromStored('', 'all', 2026)).toBe('all');
    expect(yearSelectionFromStored('abc', 2026, 2026)).toBe(2026);
  });
});
