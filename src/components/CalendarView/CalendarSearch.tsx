import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import dayjs from 'dayjs';

import ListSearchInput from '../inputs/ListSearchInput';
import {
  CALENDAR_SEARCH_LIMIT,
  groupCalendarSearchResults,
  type CalendarSearchResult,
} from '../../utils/Calendar/calendarSearchResults';

type Props = {
  value: string;
  onChange: (next: string) => void;
  results: CalendarSearchResult[];
  onSelect: (result: CalendarSearchResult) => void;
  placeholder?: string;
};

const PANEL_GAP = 6;
const PANEL_HEIGHT = 360;
const MIN_PANEL_HEIGHT = 160;

const CalendarSearch = ({ value, onChange, results, onSelect, placeholder }: Props) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [anchor, setAnchor] = useState({ left: 0, top: 0, width: 0, maxHeight: PANEL_HEIGHT });

  const groups = useMemo(() => groupCalendarSearchResults(results), [results]);
  const showPanel = open && value.trim().length > 0;

  useEffect(() => setActive(0), [results]);

  useEffect(() => {
    if (!showPanel) return;

    const place = () => {
      const rect = wrapperRef.current?.getBoundingClientRect();
      if (!rect) return;
      const below = window.innerHeight - rect.bottom;
      // Flip up only when the space below cannot hold the panel and the space above can.
      const flip = below < PANEL_HEIGHT && rect.top > below;
      const room = flip ? rect.top - PANEL_GAP * 2 : below - PANEL_GAP * 2;
      setAnchor({
        left: rect.left,
        top: flip
          ? Math.max(PANEL_GAP, rect.top - PANEL_HEIGHT - PANEL_GAP)
          : rect.bottom + PANEL_GAP,
        width: Math.max(rect.width, 280),
        maxHeight: Math.max(MIN_PANEL_HEIGHT, Math.min(PANEL_HEIGHT, room)),
      });
    };

    place();
    // Capture, so a scrolling card moves the panel too, not just the window.
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [showPanel, groups.length]);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      // The panel is portaled out of the wrapper, so it needs its own containment check.
      if (!wrapperRef.current?.contains(target) && !panelRef.current?.contains(target)) {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  const pick = (result: CalendarSearchResult) => {
    setOpen(false);
    onSelect(result);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (!showPanel || results.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((current) => (current + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((current) => (current - 1 + results.length) % results.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      pick(results[active]);
    }
  };

  return (
    <div
      ref={wrapperRef}
      className="relative w-full"
      onFocusCapture={() => setOpen(true)}
      onKeyDown={handleKeyDown}
    >
      <ListSearchInput
        value={value}
        onChange={(next) => {
          onChange(next);
          setOpen(true);
        }}
        placeholder={placeholder ?? 'Search this calendar'}
      />

      {showPanel &&
        createPortal(
          <div
            ref={panelRef}
            role="listbox"
            aria-label="Calendar search results"
            style={{
              left: anchor.left,
              top: anchor.top,
              width: anchor.width,
              maxHeight: anchor.maxHeight,
            }}
            className="fixed z-[1055] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-white/[0.08] dark:bg-ink-900"
          >
            {results.length === 0 ? (
              <p className="px-3 py-4 text-sm text-slate-500 dark:text-ink-400">
                Nothing matches {`"${value.trim()}"`}.
              </p>
            ) : (
              <>
                {groups.map((group) => (
                  <div key={group.date}>
                    <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-ink-500">
                      {dayjs(group.date).format('dddd, D MMMM YYYY')}
                    </div>
                    {group.results.map((result) => {
                      // Read back off the flat list, which is what the arrow keys walk.
                      const index = results.indexOf(result);
                      const isActive = index === active;
                      return (
                        <button
                          key={result.key}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onClick={() => pick(result)}
                          onMouseEnter={() => setActive(index)}
                          className={`flex w-full flex-col items-start gap-0.5 rounded-lg px-3 py-2 text-left transition-colors ${
                            isActive
                              ? 'bg-blue-50 dark:bg-blue-500/10'
                              : 'hover:bg-slate-50 dark:hover:bg-ink-800'
                          }`}
                        >
                          <span className="w-full truncate text-sm font-medium text-slate-800 dark:text-ink-50">
                            {result.title}
                          </span>
                          {result.detail ? (
                            <span className="w-full truncate text-xs text-slate-500 dark:text-ink-400">
                              {result.detail}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                ))}
                {results.length === CALENDAR_SEARCH_LIMIT ? (
                  <p className="px-3 py-2 text-xs text-slate-400 dark:text-ink-500">
                    Showing the first {CALENDAR_SEARCH_LIMIT}. Narrow the search to see the rest.
                  </p>
                ) : null}
              </>
            )}
          </div>,
          document.body
        )}
    </div>
  );
};

export default CalendarSearch;
