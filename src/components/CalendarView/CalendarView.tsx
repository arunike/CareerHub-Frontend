import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { addDays, differenceInCalendarDays, format } from 'date-fns';
import { localDay as parseCalendarDate } from '../../utils/localDay';

// A safety rail on the day-expansion loop, not a product limit.
const MAX_EVENT_SPAN_DAYS = 366;
import { Button } from 'antd';
import Modal from '../modals/MobileModal';
import type { Event, EventCategory, Holiday, HolidayTab } from '../../types';
import CalendarDetailsPanel from './CalendarDetailsPanel';
import CalendarHeader from './CalendarHeader';
import CalendarSearch from './CalendarSearch';
import {
  calendarSearchResults,
  type CalendarSearchResult,
} from '../../utils/Calendar/calendarSearchResults';
import type { PtoTabPolicy } from '../../utils/TimeOff/ptoTabs';
import CalendarMonthView from './CalendarMonthView';
import type { CalendarDragItem } from './CalendarDayContent';
import CalendarRangeView from './CalendarRangeView';
import CalendarYearView from './CalendarYearView';
import type {
  AddActionHighlight,
  CalendarFilters,
  CalendarHolidayTarget,
  CalendarViewMode,
  DayData,
} from './types';
const CALENDAR_VIEW_MODES: CalendarViewMode[] = ['day', 'threeDay', 'week', 'month', 'year'];
const formatIsoDay = (date: Date) => format(date, 'yyyy-MM-dd');

import { getHeaderLabel, getVisibleRangeDates, quickAddLayout, shiftAnchorDate } from './utils';
import { OBSERVED_HOLIDAY_COLOR } from '../../utils/holidayTabColors';
import { OBSERVED_TAB_LABEL, OBSERVED_TAB_VALUE } from '../../utils/Holidays/observance';

interface CalendarViewProps {
  events: Event[];
  customHolidays: Holiday[];
  observedHolidays: Holiday[];
  categories?: EventCategory[];
  holidayTabs?: HolidayTab[];
  ptoTabPolicy?: PtoTabPolicy;
  onSetTabCharges?: (tabId: string, charges: boolean) => void;
  addActionHighlight?: AddActionHighlight;
  loading?: boolean;
  onEventSelect?: (event: Event, day?: Date) => void;
  onItemDrop?: (item: CalendarDragItem, day: Date) => void;
  onHolidaySelect?: (holiday: Holiday) => void;
  onAddEvent?: (day: Date) => void;
  onAddHoliday?: (day: Date, target: CalendarHolidayTarget) => void;
  allowObservedTab?: boolean;
  // Merged into the calendar header rather than leaving an empty band under the page title.
  pageControls?: React.ReactNode;
  // Its own term, never the list's: a filter left on one view must not silently change the other.
  search?: string;
  onSearchChange?: (next: string) => void;
  // Given the calendar's own anchor, so a control beside the arrows follows what is on screen.
  navLeading?: (anchorDate: Date) => React.ReactNode;
  // Colour for time off with no tab. Configurable, so it cannot be hardcoded here.
  defaultHolidayColor?: string;
  observedHolidayColor?: string;
}

const CalendarView: React.FC<CalendarViewProps> = ({
  events,
  customHolidays,
  observedHolidays,
  categories = [],
  holidayTabs = [],
  ptoTabPolicy,
  onSetTabCharges,
  addActionHighlight = 'all',
  loading = false,
  onEventSelect,
  onItemDrop,
  onHolidaySelect,
  onAddEvent,
  onAddHoliday,
  allowObservedTab = false,
  pageControls,
  search,
  onSearchChange,
  navLeading,
  defaultHolidayColor,
  observedHolidayColor,
}) => {
  const today = new Date();
  // In the URL, so a refresh or a shared link lands on the same month and the same view.
  const [params, setParams] = useSearchParams();
  const urlMode = params.get('cal') as CalendarViewMode | null;
  const urlOn = params.get('on');
  const [viewMode, setViewMode] = useState<CalendarViewMode>(
    urlMode && CALENDAR_VIEW_MODES.includes(urlMode) ? urlMode : 'month'
  );
  const [anchorDate, setAnchorDate] = useState(
    urlOn && !Number.isNaN(parseCalendarDate(urlOn).getTime()) ? parseCalendarDate(urlOn) : today
  );
  const [selectedDate, setSelectedDate] = useState(today);
  const [pendingAddDate, setPendingAddDate] = useState<Date | null>(null);
  const [filters, setFilters] = useState<CalendarFilters>({
    eventCategoryIds: new Set(['uncategorized']),
    customHolidayTabs: new Set(['default']),
    observed: true,
  });

  const hasUncategorizedEvents = events.some((event) => !event.category);

  useEffect(() => {
    setFilters((currentFilters) => {
      const nextEventCategoryIds = new Set<number | 'uncategorized'>();
      categories.forEach((category) => {
        if (currentFilters.eventCategoryIds.has(category.id)) {
          nextEventCategoryIds.add(category.id);
        }
      });

      if (currentFilters.eventCategoryIds.has('uncategorized')) {
        nextEventCategoryIds.add('uncategorized');
      }

      categories.forEach((category) => {
        if (!currentFilters.eventCategoryIds.has(category.id)) {
          nextEventCategoryIds.add(category.id);
        }
      });

      const nextCustomHolidayTabs = new Set<string | 'default'>();
      if (currentFilters.customHolidayTabs.has('default')) {
        nextCustomHolidayTabs.add('default');
      }
      holidayTabs.forEach((tab) => {
        if (currentFilters.customHolidayTabs.has(tab.id)) {
          nextCustomHolidayTabs.add(tab.id);
        }
      });
      holidayTabs.forEach((tab) => {
        if (!currentFilters.customHolidayTabs.has(tab.id)) {
          nextCustomHolidayTabs.add(tab.id);
        }
      });

      return {
        eventCategoryIds: nextEventCategoryIds,
        customHolidayTabs: nextCustomHolidayTabs,
        observed: currentFilters.observed,
      };
    });
  }, [categories, holidayTabs]);

  // Days of a span that were edited on their own; the parent yields to them there.
  const overriddenDays = new Map<number, Set<string>>();
  events.forEach((event) => {
    if (!event.span_parent || !event.override_date) return;
    const days = overriddenDays.get(event.span_parent) ?? new Set<string>();
    days.add(event.override_date);
    overriddenDays.set(event.span_parent, days);
  });

  // A multi-day event is indexed under every day it covers, so it shows on each of them.
  const eventsByDate: Record<string, Event[]> = {};
  events.forEach((event) => {
    const skip = overriddenDays.get(event.id);
    const start = parseCalendarDate(event.date);
    const last = event.end_date ? parseCalendarDate(event.end_date) : start;
    // Guard against a bad range so a malformed record cannot spin here.
    const span = Math.min(Math.max(differenceInCalendarDays(last, start), 0), MAX_EVENT_SPAN_DAYS);
    for (let offset = 0; offset <= span; offset += 1) {
      const key = format(addDays(start, offset), 'yyyy-MM-dd');
      if (skip?.has(key)) continue;
      if (!eventsByDate[key]) eventsByDate[key] = [];
      eventsByDate[key].push(event);
    }
  });

  Object.values(eventsByDate).forEach((items) => {
    items.sort((a, b) => a.start_time.localeCompare(b.start_time));
  });

  const datedCustomHolidays: Record<string, Holiday[]> = {};
  const recurringCustomHolidays: Record<string, Holiday[]> = {};
  const holidayTabsById = holidayTabs.reduce<Record<string, HolidayTab>>((acc, tab) => {
    acc[tab.id] = tab;
    return acc;
  }, {});

  customHolidays.forEach((holiday) => {
    const key = holiday.is_recurring ? holiday.date.substring(5) : holiday.date;
    const target = holiday.is_recurring ? recurringCustomHolidays : datedCustomHolidays;
    const holidayTab = holiday.tab ? holidayTabsById[holiday.tab] : undefined;
    const displayHoliday = {
      ...holiday,
      tab_color: holidayTab?.color ?? defaultHolidayColor,
      tab_name: holidayTab?.name,
    };

    if (!target[key]) {
      target[key] = [];
    }
    target[key].push(displayHoliday);
  });

  const observedHolidaysByDate: Record<string, Holiday[]> = {};
  // An ignored day is not observed at all, so it is off the calendar rather than drawn struck through.
  observedHolidays.forEach((rawHoliday) => {
    if (rawHoliday.is_ignored) return;
    // Resolved here so every consumer reads it off the holiday rather than hardcoding a grey.
    const holiday = {
      ...rawHoliday,
      tab_color: observedHolidayColor ?? OBSERVED_HOLIDAY_COLOR,
    };
    if (!observedHolidaysByDate[holiday.date]) {
      observedHolidaysByDate[holiday.date] = [];
    }
    observedHolidaysByDate[holiday.date].push(holiday);
  });

  const getDayData = (day: Date): DayData => {
    const dayKey = format(day, 'yyyy-MM-dd');
    const monthDayKey = format(day, 'MM-dd');
    const dayEvents = eventsByDate[dayKey] ?? [];
    const dayCustomHolidays = [
      ...(datedCustomHolidays[dayKey] ?? []),
      ...(recurringCustomHolidays[monthDayKey] ?? []),
    ];

    return {
      events: dayEvents.filter((event) =>
        filters.eventCategoryIds.has(event.category ?? 'uncategorized')
      ),
      customHolidays: dayCustomHolidays.filter((holiday) =>
        filters.customHolidayTabs.has(holiday.tab || 'default')
      ),
      observedHolidays: filters.observed ? (observedHolidaysByDate[dayKey] ?? []) : [],
    };
  };

  const handleDateSelect = (day: Date) => {
    setSelectedDate(day);
    setAnchorDate(day);
  };

  // Apple's behaviour: the grid keeps every day, and picking a result goes to the one you meant.
  const searchResults = React.useMemo(
    () => calendarSearchResults(events, customHolidays, observedHolidays, search ?? ''),
    [events, customHolidays, observedHolidays, search]
  );

  const handleSearchSelect = (result: CalendarSearchResult) => {
    const day = parseCalendarDate(result.date);
    setSelectedDate(day);
    setAnchorDate(day);
    if (result.kind === 'event') onEventSelect?.(result.event, day);
    else onHolidaySelect?.(result.holiday);
  };

  const handleViewModeChange = (nextViewMode: CalendarViewMode) => {
    setViewMode(nextViewMode);
    setAnchorDate(selectedDate);
  };

  const shiftRange = (direction: 'prev' | 'next') => {
    const nextDate = shiftAnchorDate(viewMode, anchorDate, direction);
    setAnchorDate(nextDate);
    setSelectedDate(nextDate);
  };

  const goToToday = () => {
    setAnchorDate(today);
    setSelectedDate(today);
  };

  const toggleEventCategory = (categoryId: number | 'uncategorized') => {
    setFilters((currentFilters) => {
      const nextIds = new Set(currentFilters.eventCategoryIds);
      if (nextIds.has(categoryId)) {
        nextIds.delete(categoryId);
      } else {
        nextIds.add(categoryId);
      }
      return { ...currentFilters, eventCategoryIds: nextIds };
    });
  };

  const toggleCustomHolidayTab = (tabId: string | 'default') => {
    setFilters((currentFilters) => {
      const nextIds = new Set(currentFilters.customHolidayTabs);
      if (nextIds.has(tabId)) {
        nextIds.delete(tabId);
      } else {
        nextIds.add(tabId);
      }
      return { ...currentFilters, customHolidayTabs: nextIds };
    });
  };

  const handleDateDoubleClick = (day: Date) => {
    if (loading || (!onAddEvent && !onAddHoliday)) return;
    setSelectedDate(day);
    setAnchorDate(day);
    setPendingAddDate(day);
  };

  const handleViewMore = (day: Date) => {
    setSelectedDate(day);
    setAnchorDate(day);
  };

  const handleAddEvent = () => {
    if (!pendingAddDate || loading) return;
    onAddEvent?.(pendingAddDate);
    setPendingAddDate(null);
  };

  const handleAddHoliday = (target: CalendarHolidayTarget) => {
    if (!pendingAddDate || loading) return;
    onAddHoliday?.(pendingAddDate, target);
    setPendingAddDate(null);
  };

  const selectedDayData = getDayData(selectedDate);
  useEffect(() => {
    const next = new URLSearchParams(params);
    next.set('cal', viewMode);
    next.set('on', formatIsoDay(anchorDate));
    if (next.toString() !== params.toString()) setParams(next, { replace: true });
    // Only the two values we own; re-running on every params change would fight other writers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, anchorDate]);

  const visibleRangeDates = getVisibleRangeDates(viewMode, anchorDate);
  const canAddFromCalendar = !!onAddEvent || !!onAddHoliday;
  const {
    highlightEvent: shouldHighlightEventAdd,
    highlightHoliday: shouldHighlightHolidayAdd,
    holidayFirst: holidayAddFirst,
  } = quickAddLayout(addActionHighlight);

  const addEventButton = onAddEvent ? (
    <Button
      type={shouldHighlightEventAdd ? 'primary' : 'default'}
      onClick={handleAddEvent}
      disabled={loading}
      block
    >
      Add Event
    </Button>
  ) : null;

  const addHolidayButtons = onAddHoliday ? (
    <>
      <Button
        type={shouldHighlightHolidayAdd ? 'primary' : 'default'}
        onClick={() => handleAddHoliday({ tab: null, label: 'My Time Off' })}
        block
      >
        Add Time Off
      </Button>
      {holidayTabs.map((tab) => (
        <Button
          key={tab.id}
          type={shouldHighlightHolidayAdd ? 'primary' : 'default'}
          onClick={() => handleAddHoliday({ tab: tab.id, label: tab.name })}
          block
        >
          Add {tab.name}
        </Button>
      ))}
      {allowObservedTab ? (
        <Button
          type={shouldHighlightHolidayAdd ? 'primary' : 'default'}
          onClick={() => handleAddHoliday({ tab: OBSERVED_TAB_VALUE, label: OBSERVED_TAB_LABEL })}
          block
        >
          Add {OBSERVED_TAB_LABEL}
        </Button>
      ) : null}
    </>
  ) : null;

  return (
    <div>
      <CalendarHeader
        pageControls={pageControls}
        searchControl={
          onSearchChange ? (
            <CalendarSearch
              value={search ?? ''}
              onChange={onSearchChange}
              results={searchResults}
              onSelect={handleSearchSelect}
            />
          ) : null
        }
        navLeading={navLeading?.(anchorDate)}
        defaultHolidayColor={defaultHolidayColor}
        observedHolidayColor={observedHolidayColor}
        headerLabel={getHeaderLabel(viewMode, anchorDate)}
        viewMode={viewMode}
        onViewModeChange={handleViewModeChange}
        onShiftRange={shiftRange}
        onGoToToday={goToToday}
        categories={categories}
        holidayTabs={holidayTabs}
        ptoTabPolicy={ptoTabPolicy}
        onSetTabCharges={onSetTabCharges}
        filters={filters}
        hasUncategorizedEvents={hasUncategorizedEvents}
        loading={loading}
        onToggleEventCategory={toggleEventCategory}
        onToggleCustomHolidayTab={toggleCustomHolidayTab}
        onToggleObserved={() =>
          setFilters((currentFilters) => ({
            ...currentFilters,
            observed: !currentFilters.observed,
          }))
        }
      />

      <div className="relative">
        {loading && (
          <div className="absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-white/70 dark:bg-ink-900/70 backdrop-blur-[1px]">
            <div className="rounded-full border border-blue-100 dark:border-blue-500/20 bg-white dark:bg-ink-900 px-4 py-2 text-sm font-medium text-blue-700 dark:text-blue-300 shadow-sm">
              Loading calendar data...
            </div>
          </div>
        )}

        <div className={loading ? 'pointer-events-none opacity-60' : undefined}>
          {viewMode === 'month' && (
            <CalendarMonthView
              anchorDate={anchorDate}
              today={today}
              selectedDate={selectedDate}
              onDateSelect={handleDateSelect}
              onDateDoubleClick={canAddFromCalendar ? handleDateDoubleClick : undefined}
              onViewMore={handleViewMore}
              onEventSelect={onEventSelect}
              onItemDrop={onItemDrop}
              onHolidaySelect={onHolidaySelect}
              getDayData={getDayData}
            />
          )}
          {(viewMode === 'day' || viewMode === 'threeDay' || viewMode === 'week') && (
            <CalendarRangeView
              dates={visibleRangeDates}
              today={today}
              selectedDate={selectedDate}
              onDateSelect={handleDateSelect}
              onDateDoubleClick={canAddFromCalendar ? handleDateDoubleClick : undefined}
              onEventSelect={onEventSelect}
              onHolidaySelect={onHolidaySelect}
              getDayData={getDayData}
            />
          )}
          {viewMode === 'year' && (
            <CalendarYearView
              anchorDate={anchorDate}
              today={today}
              selectedDate={selectedDate}
              onDateSelect={handleDateSelect}
              onDateDoubleClick={canAddFromCalendar ? handleDateDoubleClick : undefined}
              getDayData={getDayData}
            />
          )}
        </div>
      </div>

      <CalendarDetailsPanel
        selectedDate={selectedDate}
        dayData={selectedDayData}
        onEventSelect={onEventSelect}
        onHolidaySelect={onHolidaySelect}
      />

      <Modal
        title={`Add to ${pendingAddDate ? format(pendingAddDate, 'MMMM d, yyyy') : 'calendar'}`}
        open={!!pendingAddDate}
        onCancel={() => setPendingAddDate(null)}
        footer={null}
        destroyOnHidden
      >
        <div className="grid gap-2">
          {holidayAddFirst ? (
            <>
              {addHolidayButtons}
              {addEventButton}
            </>
          ) : (
            <>
              {addEventButton}
              {addHolidayButtons}
            </>
          )}
        </div>
      </Modal>
    </div>
  );
};

export default CalendarView;
