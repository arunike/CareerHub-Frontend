import { usePersistedState } from './usePersistedState';
import {
  yearSelectionFromStored,
  yearSelectionToStored,
  type YearSelection,
} from '../utils/yearFilter';

export const usePersistedYearFilter = (storageKey: string, initial: YearSelection) =>
  usePersistedState<YearSelection>(storageKey, initial, {
    serialize: (value) => yearSelectionToStored(value),
    deserialize: (raw) => yearSelectionFromStored(raw, initial),
  });
