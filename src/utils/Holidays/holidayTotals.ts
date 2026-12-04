import type { Holiday } from '../../types';

// A switched-off observed day is one the user told us they do not get, so it is not in the total.
export const observedInEffect = (observed: Holiday[]) =>
  observed.filter((holiday) => !holiday.is_ignored);

// Both sides store a row per day, so the answer is days off rather than entries.
export const holidayDayTotal = (custom: Holiday[], observed: Holiday[]) =>
  custom.length + observedInEffect(observed).length;
