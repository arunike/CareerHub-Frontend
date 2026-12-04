import React, { useState } from 'react';
import { Popover, Switch } from 'antd';
import { CalendarOutlined, LeftOutlined, MoreOutlined, RightOutlined } from '@ant-design/icons';
import type { EventCategory, HolidayTab } from '../../types';
import { getEventCategoryColor } from '../../utils/eventCategoryColors';
import {
  UNTABBED_HOLIDAY_LABEL,
  getObservedHolidayColor,
  getHolidayTabColor,
} from '../../utils/holidayTabColors';
import SegmentedToggle from '../inputs/SegmentedToggle';
import { useIsMobile } from '../../hooks/useIsMobile';
import { useHorizontalOverflow } from '../../hooks/useHorizontalOverflow';
import { UNTABBED_KEY } from '../../utils/TimeOff/ptoTabs';
import type { PtoTabPolicy } from '../../utils/TimeOff/ptoTabs';
import type { CalendarFilters, CalendarViewMode } from './types';
import { VIEW_OPTIONS } from './types';

type Props = {
  headerLabel: string;
  viewMode: CalendarViewMode;
  onViewModeChange: (nextViewMode: CalendarViewMode) => void;
  onShiftRange: (direction: 'prev' | 'next') => void;
  onGoToToday: () => void;
  // Sits ahead of the prev/Today/next group, where a per-page control belongs.
  navLeading?: React.ReactNode;
  categories?: EventCategory[];
  holidayTabs?: HolidayTab[];
  filters: CalendarFilters;
  hasUncategorizedEvents?: boolean;
  loading?: boolean;
  onToggleEventCategory: (categoryId: number | 'uncategorized') => void;
  onToggleCustomHolidayTab: (tabId: string | 'default') => void;
  onToggleObserved: () => void;
  // Merged in here rather than sitting in an otherwise empty band under the page title.
  pageControls?: React.ReactNode;
  // Rides the month line: the legend row below is one scrolling line and has no room.
  searchControl?: React.ReactNode;
  defaultHolidayColor?: string;
  observedHolidayColor?: string;
  // Advanced Options only: flip whether a whole tab charges the PTO allowance.
  ptoTabPolicy?: PtoTabPolicy;
  onSetTabCharges?: (tabId: string, charges: boolean) => void;
};

const CalendarHeader = ({
  headerLabel,
  viewMode,
  onViewModeChange,
  onShiftRange,
  onGoToToday,
  navLeading,
  categories = [],
  holidayTabs = [],
  filters,
  hasUncategorizedEvents = false,
  loading = false,
  onToggleEventCategory,
  onToggleCustomHolidayTab,
  onToggleObserved,
  pageControls,
  searchControl,
  defaultHolidayColor,
  observedHolidayColor,
  ptoTabPolicy,
  onSetTabCharges,
}: Props) => {
  const filterButtonClassName = (active: boolean) =>
    `inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-medium transition-colors md:min-h-0 md:px-2.5 md:py-1 md:text-sm ${
      active
        ? 'border-gray-200 dark:border-white/[0.08] bg-white dark:bg-ink-900 text-gray-700 dark:text-ink-100 shadow-sm hover:border-blue-200'
        : 'border-gray-200 dark:border-white/[0.08] bg-gray-50 dark:bg-ink-900 text-gray-400 dark:text-ink-500 hover:text-gray-500'
    } ${loading ? 'cursor-not-allowed opacity-60' : ''}`;

  const isMobile = useIsMobile();
  // Re-measured when chips are added or removed, which changes the row's width without resizing it.
  const {
    ref: legendRef,
    fadeStart: legendFadeStart,
    fadeEnd: legendFadeEnd,
  } = useHorizontalOverflow<HTMLDivElement>(
    `${categories.length}:${holidayTabs.length}:${hasUncategorizedEvents}`
  );

  // Kept open-aware so the phone's kebab can report its state, and so only one panel is ever open.
  const [openOptionsTab, setOpenOptionsTab] = useState<string | null>(null);

  const tabOptionsPopover = (tabId: string, tabName: string, trigger: React.ReactElement) => (
    <Popover
      open={openOptionsTab === tabId}
      onOpenChange={(next) => setOpenOptionsTab(next ? tabId : null)}
      trigger={isMobile ? 'click' : ['hover', 'focus']}
      placement="bottomLeft"
      overlayClassName="calendar-tab-options"
      content={
        <div className="w-full space-y-3 sm:w-64">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-ink-500">
            {tabName}
          </div>
          <div className="flex items-start justify-between gap-3">
            <span className="min-w-0">
              <span className="block text-sm font-medium text-slate-700 dark:text-ink-100">
                Counts against my PTO
              </span>
              <span className="block text-xs text-slate-500 dark:text-ink-400">
                Applies to every day in this tab. A single day can still opt out.
              </span>
            </span>
            <Switch
              size="small"
              checked={ptoTabPolicy?.chargingTabs.has(tabId) ?? false}
              onChange={(next) => onSetTabCharges?.(tabId, next)}
              aria-label={`${tabName} charges PTO`}
            />
          </div>
        </div>
      }
    >
      {trigger}
    </Popover>
  );

  // Advanced Options only: the chip opens its own panel, and the phone keeps a kebab because it has no hover.
  const withTabOptions = (tabId: string, tabName: string, chip: React.ReactElement) => {
    if (!ptoTabPolicy || !onSetTabCharges) return chip;
    if (!isMobile) return tabOptionsPopover(tabId, tabName, chip);
    return (
      <span className="inline-flex shrink-0 items-center gap-1">
        {chip}
        {tabOptionsPopover(
          tabId,
          tabName,
          <button
            type="button"
            disabled={loading}
            aria-haspopup="dialog"
            aria-expanded={openOptionsTab === tabId}
            aria-label={`${tabName} options`}
            className={`inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-gray-50 text-gray-400 dark:border-white/[0.08] dark:bg-ink-900 dark:text-ink-500 ${
              loading ? 'cursor-not-allowed opacity-60' : ''
            }`}
          >
            <MoreOutlined className="text-sm" />
          </button>
        )}
      </span>
    );
  };

  const rangeButtonClassName =
    'inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900 text-slate-600 dark:text-ink-200 transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-out hover:border-slate-300 hover:bg-slate-50 dark:hover:bg-ink-800 hover:text-slate-900 dark:hover:text-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 sm:size-9';

  const navCluster = (
    <div
      className="flex items-center justify-end gap-1.5"
      role="group"
      aria-label="Calendar navigation"
    >
      {navLeading}
      <button
        type="button"
        onClick={() => onShiftRange('prev')}
        disabled={loading}
        aria-label="Previous calendar period"
        className={rangeButtonClassName}
      >
        <LeftOutlined className="text-sm" />
      </button>

      <button
        type="button"
        onClick={onGoToToday}
        disabled={loading}
        className="inline-flex h-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-ink-900 px-3.5 text-sm font-medium text-slate-700 dark:text-ink-100 transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-out hover:border-slate-300 hover:bg-slate-50 dark:hover:bg-ink-800 hover:text-slate-950 dark:hover:text-ink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:ring-offset-2 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 sm:h-9 sm:px-3"
      >
        Today
      </button>

      <button
        type="button"
        onClick={() => onShiftRange('next')}
        disabled={loading}
        aria-label="Next calendar period"
        className={rangeButtonClassName}
      >
        <RightOutlined className="text-sm" />
      </button>
    </div>
  );

  return (
    <div className="mb-4 flex flex-col gap-4 sm:mb-6 xl:grid xl:grid-cols-[minmax(12rem,1fr)_auto] xl:items-center xl:gap-x-6 xl:gap-y-3">
      <div className="flex flex-col gap-3 xl:contents">
        <div className="flex flex-wrap items-center gap-2 xl:col-start-1 xl:row-start-1">
          <h2 className="mr-auto flex min-w-0 items-center gap-2 text-lg font-semibold text-slate-800 dark:text-ink-50 sm:text-xl">
            <CalendarOutlined className="text-lg text-slate-500 dark:text-ink-400" />
            {headerLabel}
          </h2>
          {/* Beside the label on a phone, where a calendar's month arrows are expected. */}
          <div className="shrink-0 xl:hidden">{navCluster}</div>
        </div>

        {/* Its own row, shared with the month arrows: stacked under the label nothing aligned. */}
        <div className="flex items-center gap-3 xl:col-span-2 xl:col-start-1 xl:row-start-2">
          {searchControl ? <div className="w-full max-w-sm">{searchControl}</div> : null}
          <div className="ml-auto hidden shrink-0 xl:block">{navCluster}</div>
        </div>

        {/* Full width: sharing a row with the controls made its length a per-page accident. */}
        <div
          ref={legendRef}
          data-fade-start={legendFadeStart || undefined}
          data-fade-end={legendFadeEnd || undefined}
          className="calendar-legend-scroll -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 xl:col-span-2 xl:col-start-1 xl:row-start-3"
        >
          {categories.map((category) => {
            const categoryColor = getEventCategoryColor(category);
            const active = filters.eventCategoryIds.has(category.id);

            return (
              <button
                key={category.id}
                type="button"
                onClick={() => onToggleEventCategory(category.id)}
                disabled={loading}
                aria-pressed={active}
                className={filterButtonClassName(active)}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: active ? categoryColor.dot : '#d1d5db' }}
                />
                <span>{category.name}</span>
              </button>
            );
          })}

          {(categories.length === 0 || hasUncategorizedEvents) && (
            <button
              type="button"
              onClick={() => onToggleEventCategory('uncategorized')}
              disabled={loading}
              aria-pressed={filters.eventCategoryIds.has('uncategorized')}
              className={filterButtonClassName(filters.eventCategoryIds.has('uncategorized'))}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{
                  backgroundColor: filters.eventCategoryIds.has('uncategorized')
                    ? '#2563eb'
                    : '#d1d5db',
                }}
              />
              <span>Event</span>
            </button>
          )}

          {withTabOptions(
            UNTABBED_KEY,
            UNTABBED_HOLIDAY_LABEL,
            <button
              type="button"
              onClick={() => onToggleCustomHolidayTab('default')}
              disabled={loading}
              aria-pressed={filters.customHolidayTabs.has('default')}
              className={filterButtonClassName(filters.customHolidayTabs.has('default'))}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{
                  backgroundColor: filters.customHolidayTabs.has('default')
                    ? getHolidayTabColor(defaultHolidayColor).dot
                    : '#d1d5db',
                }}
              />
              <span>{UNTABBED_HOLIDAY_LABEL}</span>
            </button>
          )}

          {holidayTabs.map((tab) => {
            const tabColor = getHolidayTabColor(tab.color);
            const active = filters.customHolidayTabs.has(tab.id);

            return (
              <React.Fragment key={tab.id}>
                {withTabOptions(
                  tab.id,
                  tab.name,
                  <button
                    type="button"
                    onClick={() => onToggleCustomHolidayTab(tab.id)}
                    disabled={loading}
                    aria-pressed={active}
                    className={filterButtonClassName(active)}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: active ? tabColor.dot : '#d1d5db' }}
                    />
                    <span>{tab.name}</span>
                  </button>
                )}
              </React.Fragment>
            );
          })}

          <button
            type="button"
            onClick={onToggleObserved}
            disabled={loading}
            aria-pressed={filters.observed}
            className={filterButtonClassName(filters.observed)}
          >
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{
                backgroundColor: filters.observed
                  ? getObservedHolidayColor(observedHolidayColor).dot
                  : '#d1d5db',
              }}
            />
            <span>Observed</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:items-end xl:contents">
        {/* Filters and the view switch only; the month arrows ride the search row below. */}
        <div className="calendar-header-controls flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end xl:col-start-2 xl:row-start-1">
          {pageControls}
          <div className="scrollbar-none -mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            <SegmentedToggle
              value={viewMode}
              onChange={onViewModeChange}
              wrapperClassName="w-max rounded-xl border border-gray-200 dark:border-white/[0.08] bg-white dark:bg-ink-900 p-1 shadow-sm"
              buttonClassName="px-3 py-1.5"
              options={VIEW_OPTIONS.map((option) => ({
                ...option,
                activeClassName: 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300',
              }))}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default CalendarHeader;
