import { useEffect, useMemo, useState } from 'react';
import { usePersistedYearFilter } from '../../hooks/usePersistedYearFilter';
import { Typography, Space, Form, Input, Select, message, Button, Grid } from 'antd';
import Modal from '../../components/modals/MobileModal';
import { LinkOutlined, PlusOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import utc from 'dayjs/plugin/utc';
import timezonePlugin from 'dayjs/plugin/timezone';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Event } from '../../types';
import { createCategory } from '../../api';
import type { Holiday } from '../../types';
import RecurrenceModal from '../../components/modals/RecurrenceModal';
import PageShell from '../../components/layout/PageShell';
import { PageState } from '../../components/feedback/PageState';
import type { CalendarHolidayTarget } from '../../components/CalendarView/types';
import CalendarHolidayModal from '../../components/CalendarView/CalendarHolidayModal';
import { observedDaysOf } from '../../utils/TimeOff/observedDays';
import { ptoTabPolicyOf } from '../../utils/TimeOff/ptoTabs';
import { useObservance } from '../../hooks/Holidays/useObservance';
import CalendarWorkspace from '../../components/CalendarView/CalendarWorkspace';
import EventsFilterBar from '../../components/Events/EventsFilterBar';
import { useEventsData } from '../../hooks/Events/useEventsData';
import { useEventSelection } from '../../hooks/Events/useEventSelection';
import { useEventForm } from '../../hooks/Events/useEventForm';
import { useEventMutations } from '../../hooks/Events/useEventMutations';
import EventEditorModal from '../../components/Events/EventEditorModal';
import EventViewModal from '../../components/Events/EventViewModal';
import { useCalendarContentView } from '../../hooks/useCalendarContentView';
import { usePersistedState } from '../../hooks/usePersistedState';
import { TIMEZONE_OPTIONS, getBrowserTimeZone, normalizeTimeZone } from '../../lib/timezones';
import LinkInterviewsModal from '../../components/Events/LinkInterviewsModal';
import EventsListSection from '../../components/Events/EventsListSection';
import { holidayRunMembers } from '../../utils/Holidays/holidayGrouping';

dayjs.extend(customParseFormat);
dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const { Text } = Typography;

const Events = () => {
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const [form] = Form.useForm();
  const [messageApi, contextHolder] = message.useMessage();

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);

  const [categoryFilter, setCategoryFilter] = useState<number | 'ALL'>('ALL');
  const [listSearch, setListSearch] = useState('');
  const [debouncedListSearch, setDebouncedListSearch] = useState('');
  const [calendarSearch, setCalendarSearch] = useState('');
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null);
  const [sortBy, setSortBy] = useState<'date' | 'duration'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [userTimezone, setUserTimezone] = usePersistedState<string>(
    'userTimezone',
    getBrowserTimeZone,
    {
      serialize: (value) => value,
      deserialize: (raw) => normalizeTimeZone(raw),
    }
  );
  const [selectedYear, setSelectedYear] = usePersistedYearFilter('eventsSelectedYear', 'all');

  // How the next save applies to a multi-day span, and which day was clicked.
  const [viewingEvent, setViewingEvent] = useState<Event | null>(null);
  const eventDeepLink = useLocation();
  const navigateEvents = useNavigate();
  const [viewingDay, setViewingDay] = useState<string | null>(null);
  const [isLinkInterviewsOpen, setIsLinkInterviewsOpen] = useState(false);
  const [pendingCalendarHoliday, setPendingCalendarHoliday] = useState<{
    date: Date;
    target: CalendarHolidayTarget;
  } | null>(null);
  const [editingHoliday, setEditingHoliday] = useState<Holiday | null>(null);

  const [contentView, setContentView] = useCalendarContentView('eventsContentView');

  const {
    events,
    setEvents,
    calendarEvents,
    setCalendarEvents,
    customHolidays,
    observedHolidays,
    holidayTabs,
    defaultTabChargesPto,
    defaultHolidayColor,
    observedHolidayColor,
    eventsTotal,
    eventsUnlocked,
    loading,
    loadError,
    calendarLoading,
    calendarLoadError,
    categories,
    setCategories,
    defaultDuration,
    defaultCategory,
    fetchData,
    fetchCategories,
    fetchCalendarData,
  } = useEventsData({
    currentPage,
    pageSize,
    categoryFilter,
    dateRange,
    search: debouncedListSearch,
    sortBy,
    sortOrder,
    selectedYear,
    setCurrentPage,
    setUserTimezone,
    messageApi,
  });

  // 300ms, the same wait the applications filter uses, so typing is not one request per keystroke.
  useEffect(() => {
    const timeoutId = window.setTimeout(() => setDebouncedListSearch(listSearch.trim()), 300);
    return () => window.clearTimeout(timeoutId);
  }, [listSearch]);

  // A narrower result set has fewer pages, so page 9 of the old one does not exist.
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedListSearch]);

  // ?event=<id> opens that event once the list has it, then clears the param.
  useEffect(() => {
    const requested = Number(new URLSearchParams(eventDeepLink.search).get('event'));
    if (!requested) return;
    const match = events.find((candidate) => candidate.id === requested);
    if (!match) return;
    setViewingEvent(match);
    navigateEvents('/events', { replace: true });
  }, [eventDeepLink.search, events, navigateEvents]);

  const observedDates = useMemo(() => observedDaysOf(observedHolidays), [observedHolidays]);
  const eventsPtoTabPolicy = useMemo(
    () =>
      ptoTabPolicyOf({
        holiday_tabs: holidayTabs,
        default_holiday_counts_as_pto: defaultTabChargesPto,
      }),
    [holidayTabs, defaultTabChargesPto]
  );
  const { toggleObservance } = useObservance({ fetchData: fetchCalendarData, messageApi });

  const paginatedEvents = events;
  const availableYears = useMemo(
    () => (typeof selectedYear === 'number' ? [selectedYear] : []),
    [selectedYear]
  );

  const handleYearChange = (year: number | 'all') => {
    setSelectedYear(year);
  };

  const hasEventFilters = categoryFilter !== 'ALL' || Boolean(dateRange?.[0] || dateRange?.[1]);
  const clearEventFilters = () => {
    setCategoryFilter('ALL');
    setDateRange(null);
    setCurrentPage(1);
  };
  const listLoadFailed = loadError && events.length === 0;
  const calendarLoadFailed =
    calendarLoadError &&
    calendarEvents.length === 0 &&
    customHolidays.length === 0 &&
    observedHolidays.length === 0;

  const handleCalendarHolidayAdd = (date: Date, target: CalendarHolidayTarget) => {
    setEditingHoliday(null);
    setPendingCalendarHoliday({ date, target });
  };

  const {
    isFormOpen,
    setIsFormOpen,
    editingId,
    editingEvent,
    showRecurrenceModal,
    setShowRecurrenceModal,
    recurrenceRule,
    setRecurrenceRule,
    newCategoryName,
    setNewCategoryName,
    newCategoryIcon,
    setNewCategoryIcon,
    locationType,
    setLocationType,
    handleAdd,
    handleEdit,
    spanEditDays,
    onSpanScopeChange,
    handleDuplicate,
    onFinish,
  } = useEventForm({
    events,
    form,
    categories,
    setCategories,
    defaultDuration,
    defaultCategory,
    userTimezone,
    fetchData,
    fetchCalendarData,
    messageApi,
  });

  const eventEmptyState = (
    <PageState
      title={
        hasEventFilters
          ? 'No matching events'
          : selectedYear === 'all'
            ? 'No events yet'
            : `No events in ${selectedYear}`
      }
      description={
        hasEventFilters
          ? 'No saved events match the current category and date filters.'
          : selectedYear === 'all'
            ? 'Add an interview, deadline, follow-up, or personal event to keep it on your calendar.'
            : 'Choose another year, show all years, or add an event for this year.'
      }
      actionLabel={
        hasEventFilters ? 'Clear filters' : selectedYear === 'all' ? 'Add event' : 'Show all years'
      }
      onAction={
        hasEventFilters
          ? clearEventFilters
          : selectedYear === 'all'
            ? () => handleAdd()
            : () => handleYearChange('all')
      }
    />
  );

  const {
    selectedIds,
    setSelectedIds,
    isAnySelectedLocked,
    handleSelectChange,
    handleSelectAll,
    handleBulkDelete,
    handleBulkToggleLock,
  } = useEventSelection({ events, fetchData, fetchCalendarData, messageApi });

  const {
    isDeleteAllOpen,
    setIsDeleteAllOpen,
    showImport,
    setShowImport,
    setImportFile,
    handleDelete,
    handleDeleteAction,
    handleCalendarHolidayDelete,
    handleDeleteAll,
    handleImportUpload,
    handleCalendarHolidaySelect,
    handleCalendarHolidaySubmit,
    handleExportWrapper,
    toggleLock,
    formatEventTime,
    handleCalendarItemDrop,
  } = useEventMutations({
    observedHolidays,
    setEvents,
    customHolidays,
    setCalendarEvents,
    pendingCalendarHoliday,
    editingHoliday,
    setPendingCalendarHoliday,
    setEditingHoliday,
    setViewingEvent,
    setSelectedIds,
    fetchData,
    fetchCalendarData,
    messageApi,
  });

  const timezoneControl = (
    <Select
      aria-label="Display timezone"
      value={normalizeTimeZone(userTimezone)}
      onChange={(value) => setUserTimezone(normalizeTimeZone(value))}
      className="toolbar-select w-full sm:w-[220px]"
      showSearch
      optionFilterProp="label"
      options={TIMEZONE_OPTIONS}
    />
  );

  return (
    <>
      {contextHolder}
      <PageShell
        title="Events"
        subtitle="Interviews, deadlines and anything else you want on the calendar."
        count={eventsTotal}
        countLabel="events"
        secondaryActions={
          <Button
            className="toolbar-btn"
            size="large"
            icon={<LinkOutlined />}
            onClick={() => setIsLinkInterviewsOpen(true)}
          >
            Link interviews
          </Button>
        }
        secondaryMenuItems={[
          {
            key: 'link-interviews',
            icon: <LinkOutlined />,
            label: 'Link interviews',
            onClick: () => setIsLinkInterviewsOpen(true),
          },
        ]}
        onDeleteAll={() => setIsDeleteAllOpen(true)}
        deleteAllDisabled={eventsUnlocked === 0}
        onExport={handleExportWrapper}
        exportFilename="events"
        onImport={() => setShowImport(true)}
        onPrimaryAction={handleAdd}
        primaryActionLabel="Add Event"
        primaryActionIcon={<PlusOutlined />}
      >
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          {/* Header & Actions */}

          {contentView === 'list' && listLoadFailed ? (
            <PageState
              tone="error"
              title="Events could not be loaded"
              description="Your saved events were not changed. Check your connection and try again."
              actionLabel="Retry loading events"
              onAction={() => void fetchData()}
            />
          ) : contentView === 'calendar' && calendarLoadFailed ? (
            <PageState
              tone="error"
              title="Calendar could not be loaded"
              description="Your events and holidays were not changed. Check your connection and try again."
              actionLabel="Retry loading calendar"
              onAction={() => void fetchCalendarData()}
            />
          ) : (
            <CalendarWorkspace
              contentView={contentView}
              onContentViewChange={setContentView}
              selectedYear={selectedYear}
              onYearChange={handleYearChange}
              availableYears={availableYears}
              extraControls={timezoneControl}
              search={calendarSearch}
              onSearchChange={setCalendarSearch}
              listView={
                <>
                  <EventsFilterBar
                    search={listSearch}
                    onSearchChange={setListSearch}
                    categoryFilter={categoryFilter}
                    onCategoryFilterChange={setCategoryFilter}
                    dateRange={dateRange}
                    onDateRangeChange={setDateRange}
                    sortBy={sortBy}
                    onSortByChange={setSortBy}
                    sortOrder={sortOrder}
                    onSortOrderToggle={() =>
                      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))
                    }
                    categories={categories}
                  />

                  {!loading && paginatedEvents.length === 0 ? (
                    eventEmptyState
                  ) : (
                    <EventsListSection
                      events={events}
                      eventsTotal={eventsTotal}
                      formatEventTime={formatEventTime}
                      handleBulkDelete={handleBulkDelete}
                      handleBulkToggleLock={handleBulkToggleLock}
                      handleDeleteAction={handleDeleteAction}
                      handleDuplicate={handleDuplicate}
                      handleEdit={handleEdit}
                      handleSelectAll={handleSelectAll}
                      handleSelectChange={handleSelectChange}
                      isAnySelectedLocked={isAnySelectedLocked}
                      loading={loading}
                      selectedIds={selectedIds}
                      setSelectedIds={setSelectedIds}
                      toggleLock={toggleLock}
                      userTimezone={userTimezone}
                      currentPage={currentPage}
                      isMobile={isMobile}
                      pageSize={pageSize}
                      paginatedEvents={paginatedEvents}
                      setCurrentPage={setCurrentPage}
                      setPageSize={setPageSize}
                      setViewingEvent={setViewingEvent}
                      viewingDay={viewingDay}
                    />
                  )}
                </>
              }
              onItemDrop={handleCalendarItemDrop}
              events={calendarEvents}
              customHolidays={customHolidays}
              observedHolidays={observedHolidays}
              categories={categories}
              holidayTabs={holidayTabs}
              defaultHolidayColor={defaultHolidayColor}
              observedHolidayColor={observedHolidayColor}
              addActionHighlight="events"
              loading={calendarLoading}
              onEventSelect={(event, day) => {
                // The calendar opens the editor directly; the list still opens the detail card.
                setViewingDay(day ? dayjs(day).format('YYYY-MM-DD') : null);
                handleEdit(event, day ? dayjs(day).format('YYYY-MM-DD') : undefined);
              }}
              onHolidaySelect={handleCalendarHolidaySelect}
              onAddEvent={handleAdd}
              onAddHoliday={handleCalendarHolidayAdd}
            />
          )}
        </Space>
      </PageShell>

      <LinkInterviewsModal
        open={isLinkInterviewsOpen}
        onClose={() => setIsLinkInterviewsOpen(false)}
        onLinked={() => {
          void fetchData();
          void fetchCalendarData();
        }}
      />

      <EventEditorModal
        open={isFormOpen}
        editingId={editingId}
        event={editingEvent}
        onDelete={handleDelete}
        form={form}
        spanDays={spanEditDays}
        onScopeChange={onSpanScopeChange}
        onCancel={() => setIsFormOpen(false)}
        onFinish={onFinish}
        defaultDuration={defaultDuration}
        categories={categories}
        newCategoryName={newCategoryName}
        onNewCategoryNameChange={setNewCategoryName}
        newCategoryIcon={newCategoryIcon}
        onNewCategoryIconChange={setNewCategoryIcon}
        onCreateCategory={async () => {
          if (!newCategoryName) return;
          await createCategory({
            name: newCategoryName,
            color: '#2563eb',
            icon: newCategoryIcon,
          });
          fetchCategories();
          setNewCategoryName('');
          setNewCategoryIcon('tag');
        }}
        locationType={locationType}
        onLocationTypeChange={setLocationType}
        recurrenceRule={recurrenceRule}
        onOpenRecurrence={() => setShowRecurrenceModal(true)}
        onClearRecurrence={() => setRecurrenceRule(null)}
      />

      {/* Recurrence Component */}
      <RecurrenceModal
        isOpen={showRecurrenceModal}
        onClose={() => setShowRecurrenceModal(false)}
        onSave={(rule) => {
          setRecurrenceRule(rule);
          setShowRecurrenceModal(false);
        }}
        initialRule={recurrenceRule || undefined}
      />

      <EventViewModal
        event={viewingEvent}
        onClose={() => setViewingEvent(null)}
        onEdit={handleEdit}
        onDuplicate={handleDuplicate}
        onDelete={handleDelete}
      />

      <CalendarHolidayModal
        ptoTabPolicy={eventsPtoTabPolicy}
        open={!!pendingCalendarHoliday || !!editingHoliday}
        mode={editingHoliday ? 'edit' : 'add'}
        groupHolidays={holidayRunMembers(customHolidays, observedHolidays, editingHoliday)}
        date={pendingCalendarHoliday?.date}
        target={pendingCalendarHoliday?.target}
        holiday={editingHoliday}
        holidayTabs={holidayTabs}
        onCancel={() => {
          setPendingCalendarHoliday(null);
          setEditingHoliday(null);
        }}
        onSubmit={handleCalendarHolidaySubmit}
        onDelete={handleCalendarHolidayDelete}
        observedDates={observedDates}
        onToggleObservance={toggleObservance}
      />

      {/* Import Modal */}
      <Modal
        title="Import Data"
        open={showImport}
        onCancel={() => setShowImport(false)}
        onOk={handleImportUpload}
        okText="Upload"
        confirmLoading={loading}
        width={isMobile ? '100%' : undefined}
      >
        <Input
          type="file"
          onChange={(e) => setImportFile(e.target.files ? e.target.files[0] : null)}
        />
      </Modal>

      {/* Delete All Modal */}
      <Modal
        title="Delete All Events"
        open={isDeleteAllOpen}
        onCancel={() => setIsDeleteAllOpen(false)}
        onOk={handleDeleteAll}
        okType="danger"
        okText="Delete All"
        width={isMobile ? '100%' : undefined}
      >
        <Text>Are you sure you want to delete all events? This cannot be undone.</Text>
      </Modal>
    </>
  );
};

export default Events;
