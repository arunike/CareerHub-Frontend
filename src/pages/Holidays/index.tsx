import { useState, useEffect, useMemo } from 'react';
import { PlusOutlined } from '@ant-design/icons';
import { usePersistedYearFilter } from '../../hooks/usePersistedYearFilter';
import { Tabs, Space, Form, Input, Switch, Typography, message } from 'antd';
import Modal from '../../components/modals/MobileModal';
import { deleteHoliday } from '../../api';
import PageShell from '../../components/layout/PageShell';
import CalendarWorkspace from '../../components/CalendarView/CalendarWorkspace';
import RecurrenceModal from '../../components/modals/RecurrenceModal';
import HolidayAddForm from '../../components/Holidays/HolidayAddForm';
import { useHolidayEvents } from '../../hooks/Holidays/useHolidayEvents';
import { useHolidaySelection } from '../../hooks/Holidays/useHolidaySelection';
import { useObservedHolidays } from '../../hooks/Holidays/useObservedHolidays';
import { useObservance } from '../../hooks/Holidays/useObservance';
import { useCalendarHolidays } from '../../hooks/Holidays/useCalendarHolidays';
import { useHolidayCrud } from '../../hooks/Holidays/useHolidayCrud';
import { useHolidayData } from '../../hooks/Holidays/useHolidayData';
import ObservedHolidayModal from '../../components/Holidays/ObservedHolidayModal';
import HolidayEditModal from '../../components/Holidays/HolidayEditModal';
import TimeOffTracker from '../../components/Holidays/TimeOffTracker';
import { usePtoRoles } from '../../hooks/Holidays/usePtoRoles';
import { observedDaysOf } from '../../utils/TimeOff/observedDays';
import { ptoTabPolicyOf, UNTABBED_KEY } from '../../utils/TimeOff/ptoTabs';
import { usePtoTabCounting } from '../../hooks/Holidays/usePtoTabCounting';
import HolidayListCard from '../../components/Holidays/HolidayListCard';
import { useCalendarContentView } from '../../hooks/useCalendarContentView';
import {
  OBSERVED_HOLIDAY_LABEL,
  UNTABBED_HOLIDAY_LABEL,
  getObservedHolidayColor,
  getHolidayTabColor,
} from '../../utils/holidayTabColors';
import EventEditorModal from '../../components/Events/EventEditorModal';
import EventViewModal from '../../components/Events/EventViewModal';
import CalendarHolidayModal from '../../components/CalendarView/CalendarHolidayModal';
import { PageState } from '../../components/feedback/PageState';
import { useLocation, useNavigate } from 'react-router-dom';
import ObservedHolidayTabPanel from '../../components/Holidays/ObservedHolidayTabPanel';
import { holidayRunMembers } from '../../utils/Holidays/holidayGrouping';
import { holidayDayTotal } from '../../utils/Holidays/holidayTotals';
import ListSearchInput from '../../components/inputs/ListSearchInput';

const { Text } = Typography;

const Holidays = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [messageApi, contextHolder] = message.useMessage();
  const [form] = Form.useForm();
  const [editForm] = Form.useForm();
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const ptoRoles = usePtoRoles();

  const [activeTab, setActiveTab] = useState('custom');
  const [listSearch, setListSearch] = useState('');
  const [calendarSearch, setCalendarSearch] = useState('');

  const [isAdvancedMode, setIsAdvancedMode] = useState(false);

  const [sortBy, setSortBy] = useState<'date' | 'name'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [selectedYear, setSelectedYear] = usePersistedYearFilter('holidaysSelectedYear', 'all');
  const [contentView, setContentView] = useCalendarContentView('holidaysContentView');

  const [isRangeMode, setIsRangeMode] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('action') !== 'create') return;
    setActiveTab('custom');
    setContentView('list');
    navigate('/holidays', { replace: true });
    window.setTimeout(() => {
      const createForm = document.getElementById('holiday-create-form');
      createForm?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      createForm?.querySelector<HTMLInputElement>('.ant-picker input')?.focus();
    }, 120);
  }, [location.search, navigate, setContentView]);

  const {
    events,
    categories,
    setCategories,
    holidays,
    observedHolidays,
    userSettings,
    setUserSettings,
    loading,
    loadError,
    fetchData,
    customTabs,
    defaultEventDuration,
    userTimezone,
    holidaysForSelectedYear,
    visibleTabHolidays,
    sortedHolidays,
    groupedHolidays,
    availableYears,
    hasLoadedData,
  } = useHolidayData({
    selectedYear,
    activeTab,
    search: listSearch,
    sortBy,
    sortOrder,
    messageApi,
  });

  const addHolidayTarget = () => {
    const openTab = contentView === 'list' ? customTabs.find((tab) => tab.id === activeTab) : null;
    return openTab
      ? { tab: openTab.id, label: openTab.name }
      : { tab: null, label: UNTABBED_HOLIDAY_LABEL };
  };

  const handleYearChange = (year: number | 'all') => {
    setSelectedYear(year);
  };

  const {
    observedForm,
    addObservedModalOpen,
    setAddObservedModalOpen,
    isObservedRangeMode,
    setIsObservedRangeMode,
    groupedObservedHolidays,
    closeObservedModal,
    handleAddObserved,
    handleDeleteObservedRange,
    handleToggleObservedHoliday,
    handleRenameObservedHoliday,
  } = useObservedHolidays({
    observedHolidays,
    search: listSearch,
    userSettings,
    fetchData,
    messageApi,
  });

  const {
    pendingCalendarHoliday,
    setPendingCalendarHoliday,
    editingCalendarHoliday,
    setEditingCalendarHoliday,
    handleCalendarHolidayAdd,
    handleCalendarHolidaySelect,
    handleCalendarHolidaySubmit,
    handleCalendarItemDrop,
  } = useCalendarHolidays({ fetchData, messageApi, holidays, observedHolidays });

  const observedDates = useMemo(() => observedDaysOf(observedHolidays), [observedHolidays]);
  const ptoTabPolicy = useMemo(() => ptoTabPolicyOf(userSettings), [userSettings]);
  const { setTabCharges } = usePtoTabCounting({ userSettings, setUserSettings });
  const { toggleObservance } = useObservance({ fetchData, messageApi });

  const {
    eventForm,
    viewingEvent,
    setViewingEvent,
    isEventFormOpen,
    setIsEventFormOpen,
    editingEventId,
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
    handleCalendarEventSelect,
    spanEditDays,
    onSpanScopeChange,
    handleCalendarAddEvent,
    handleEventEdit,
    handleCalendarEventDelete,
    handleEventFormFinish,
    handleCreateEventCategory,
  } = useHolidayEvents({
    events,
    setCategories,
    defaultEventDuration,
    userTimezone,
    fetchData,
    messageApi,
  });

  const {
    selectedIds,
    setSelectedIds,
    handleSelectChange,
    handleSelectGroup,
    handleSelectAll,
    handleBulkDelete,
    handleBulkEditClick,
    handleDeleteGroup,
  } = useHolidaySelection({
    holidays,
    editForm,
    setEditingItem,
    setEditModalOpen,
    fetchData,
    messageApi,
  });

  const {
    showImport,
    setShowImport,
    setImportFile,
    handleAdd,
    handleDelete,
    handleCalendarHolidayDelete,
    handleDuplicateHoliday,
    handleEditClick,
    handleEditSubmit,
    handleImportUpload,
    handleExportWrapper,
  } = useHolidayCrud({
    holidays,
    activeTab,
    isRangeMode,
    form,
    setEditingCalendarHoliday,
    setPendingCalendarHoliday,
    clearSelection: () => setSelectedIds([]),
    editForm,
    editingItem,
    setEditModalOpen,
    setEditingItem,
    fetchData,
    messageApi,
  });

  // 'custom' is the list's key for the untabbed bucket, which the PTO policy calls the empty string.
  const ptoTabIdOf = (tabKey: string) => (tabKey === 'custom' ? UNTABBED_KEY : tabKey);

  const renderHolidayListTab = (tabKey: string, tabLabel: string) => (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      {isAdvancedMode && tabKey !== 'observed' ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-ink-900/70 px-4 py-3">
          <div className="min-w-0">
            <div className="text-sm font-medium text-slate-700 dark:text-ink-100">
              Counts against my PTO
            </div>
            <div className="text-xs text-slate-500 dark:text-ink-400">
              Applies to everything in {tabLabel}. A single day can still opt out.
            </div>
          </div>
          <Switch
            checked={ptoTabPolicy.chargingTabs.has(ptoTabIdOf(tabKey))}
            onChange={(next) => void setTabCharges(ptoTabIdOf(tabKey), next)}
            aria-label={`${tabLabel} charges PTO`}
          />
        </div>
      ) : null}

      {/* Add Form */}
      <HolidayAddForm
        form={form}
        handleAdd={handleAdd}
        isRangeMode={isRangeMode}
        setIsRangeMode={setIsRangeMode}
      />

      {/* List */}
      <HolidayListCard
        onDeleteAll={async () => {
          try {
            await Promise.all(visibleTabHolidays.map((h) => deleteHoliday(h.id)));
            messageApi.success('All time off deleted');
            fetchData();
          } catch {
            messageApi.error('Failed to delete all');
          }
        }}
        tabLabel={tabLabel}
        selectedYear={selectedYear}
        setSelectedYear={setSelectedYear}
        listedHolidays={visibleTabHolidays}
        fetchData={fetchData}
        groupedHolidays={groupedHolidays}
        handleBulkDelete={handleBulkDelete}
        handleBulkEditClick={handleBulkEditClick}
        handleDelete={handleDelete}
        handleDeleteGroup={handleDeleteGroup}
        handleDuplicateHoliday={handleDuplicateHoliday}
        handleEditClick={handleEditClick}
        handleSelectAll={(checked: boolean) => handleSelectAll(checked, sortedHolidays)}
        handleSelectChange={handleSelectChange}
        handleSelectGroup={handleSelectGroup}
        loading={loading}
        selectedIds={selectedIds}
        setSelectedIds={setSelectedIds}
        setSortBy={setSortBy}
        setSortOrder={setSortOrder}
        sortBy={sortBy}
        sortOrder={sortOrder}
        sortedHolidays={sortedHolidays}
      />
    </Space>
  );

  const items = [
    {
      key: 'custom',
      label: (
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2 w-2 rounded-full"
            style={{
              backgroundColor: getHolidayTabColor(userSettings?.default_holiday_color).dot,
            }}
          />
          {UNTABBED_HOLIDAY_LABEL}
        </span>
      ),
      children: renderHolidayListTab('custom', UNTABBED_HOLIDAY_LABEL),
    },
    ...customTabs.map((t) => ({
      key: t.id,
      label: (
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: getHolidayTabColor(t.color).dot }}
          />
          {t.name}
        </span>
      ),
      children: renderHolidayListTab(t.id, t.name),
    })),
    {
      key: 'observed',
      label: (
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2 w-2 rounded-full"
            style={{
              backgroundColor: getObservedHolidayColor(userSettings?.observed_holiday_color).dot,
            }}
          />
          {OBSERVED_HOLIDAY_LABEL}
        </span>
      ),
      children: (
        <ObservedHolidayTabPanel
          observedForm={observedForm}
          groupedObservedHolidays={groupedObservedHolidays}
          handleDelete={handleDelete}
          handleDeleteObservedRange={handleDeleteObservedRange}
          handleToggleObservedHoliday={handleToggleObservedHoliday}
          handleRenameObservedHoliday={handleRenameObservedHoliday}
          loading={loading}
          setAddObservedModalOpen={setAddObservedModalOpen}
          setIsObservedRangeMode={setIsObservedRangeMode}
          isAdvancedMode={isAdvancedMode}
          setIsAdvancedMode={setIsAdvancedMode}
        />
      ),
    },
  ];

  return (
    <>
      {contextHolder}
      <PageShell
        title="Holidays"
        subtitle="Manage personal time off and observed holidays."
        count={holidayDayTotal(holidaysForSelectedYear, observedHolidays)}
        countLabel="days off"
        onExport={handleExportWrapper}
        exportFilename="holidays"
        onImport={() => setShowImport(true)}
        onPrimaryAction={() => handleCalendarHolidayAdd(new Date(), addHolidayTarget())}
        primaryActionLabel="Add Time Off"
        primaryActionIcon={<PlusOutlined />}
      >
        {loadError && !hasLoadedData ? (
          <PageState
            tone="error"
            title="Holidays unavailable"
            description="We couldn't load your holidays and calendar data. Your saved settings have not been changed."
            actionLabel="Try again"
            onAction={fetchData}
          />
        ) : (
          <CalendarWorkspace
            contentView={contentView}
            onContentViewChange={setContentView}
            selectedYear={selectedYear}
            onYearChange={handleYearChange}
            availableYears={availableYears}
            search={calendarSearch}
            onSearchChange={setCalendarSearch}
            listView={
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                <ListSearchInput
                  value={listSearch}
                  onChange={setListSearch}
                  placeholder="Search time off and observed holidays"
                  size="large"
                  className="max-w-xl"
                />
                <Tabs
                  className="holiday-manager-tabs"
                  activeKey={activeTab}
                  onChange={(key) => {
                    setActiveTab(key);
                    setSelectedIds([]);
                  }}
                  items={items}
                  type="card"
                />
              </Space>
            }
            navLeading={(anchorDate) => (
              <TimeOffTracker
                holidays={holidays}
                year={anchorDate.getFullYear()}
                tabColor={userSettings?.default_holiday_color}
                observedDates={observedDates}
                tabPolicy={ptoTabPolicy}
                // The full time-off editor, not the cut-down one: the tracker's rows are trips.
                onOpenDay={(holiday) => setEditingCalendarHoliday(holiday as never)}
              />
            )}
            onItemDrop={handleCalendarItemDrop}
            events={events}
            customHolidays={holidaysForSelectedYear}
            observedHolidays={observedHolidays}
            categories={categories}
            holidayTabs={customTabs}
            ptoTabPolicy={isAdvancedMode ? ptoTabPolicy : undefined}
            onSetTabCharges={isAdvancedMode ? setTabCharges : undefined}
            defaultHolidayColor={userSettings?.default_holiday_color}
            observedHolidayColor={userSettings?.observed_holiday_color}
            addActionHighlight="holidays"
            allowObservedTab={isAdvancedMode}
            // The list view carries this switch in its own panel, so it is not shown twice.
            extraControls={
              contentView === 'calendar' ? (
                <Space size={8}>
                  <Text strong>Advanced Options</Text>
                  <Switch checked={isAdvancedMode} onChange={setIsAdvancedMode} />
                </Space>
              ) : null
            }
            loading={loading}
            onEventSelect={handleCalendarEventSelect}
            onHolidaySelect={handleCalendarHolidaySelect}
            onAddEvent={handleCalendarAddEvent}
            onAddHoliday={handleCalendarHolidayAdd}
          />
        )}

        {/* Edit Modal */}
        <HolidayEditModal
          editForm={editForm}
          customTabs={customTabs}
          editModalOpen={editModalOpen}
          editingItem={editingItem}
          handleEditSubmit={handleEditSubmit}
          holidays={holidays}
          setEditModalOpen={setEditModalOpen}
        />

        {/* Import Modal */}
        <Modal
          title="Import Holidays"
          open={showImport}
          onCancel={() => setShowImport(false)}
          onOk={handleImportUpload}
          okText="Upload"
          confirmLoading={loading}
        >
          <Input
            type="file"
            onChange={(e) => setImportFile(e.target.files ? e.target.files[0] : null)}
          />
        </Modal>

        {/* Add Observed Holiday Modal */}
        <ObservedHolidayModal
          observedForm={observedForm}
          addObservedModalOpen={addObservedModalOpen}
          closeObservedModal={closeObservedModal}
          handleAddObserved={handleAddObserved}
          isObservedRangeMode={isObservedRangeMode}
          setIsObservedRangeMode={setIsObservedRangeMode}
        />

        <EventViewModal
          event={viewingEvent}
          onClose={() => setViewingEvent(null)}
          onEdit={handleEventEdit}
          onDelete={handleCalendarEventDelete}
        />

        <EventEditorModal
          open={isEventFormOpen}
          editingId={editingEventId}
          event={editingEvent}
          onDelete={handleCalendarEventDelete}
          form={eventForm}
          spanDays={spanEditDays}
          onScopeChange={onSpanScopeChange}
          onCancel={() => setIsEventFormOpen(false)}
          onFinish={handleEventFormFinish}
          defaultDuration={defaultEventDuration}
          categories={categories}
          newCategoryName={newCategoryName}
          onNewCategoryNameChange={setNewCategoryName}
          newCategoryIcon={newCategoryIcon}
          onNewCategoryIconChange={setNewCategoryIcon}
          onCreateCategory={handleCreateEventCategory}
          locationType={locationType}
          onLocationTypeChange={setLocationType}
          recurrenceRule={recurrenceRule}
          onOpenRecurrence={() => setShowRecurrenceModal(true)}
          onClearRecurrence={() => setRecurrenceRule(null)}
        />

        <RecurrenceModal
          isOpen={showRecurrenceModal}
          onClose={() => setShowRecurrenceModal(false)}
          onSave={(rule) => {
            setRecurrenceRule(rule);
            setShowRecurrenceModal(false);
          }}
          initialRule={recurrenceRule || undefined}
        />

        <CalendarHolidayModal
          ptoTabPolicy={ptoTabPolicy}
          open={!!pendingCalendarHoliday || !!editingCalendarHoliday}
          mode={editingCalendarHoliday ? 'edit' : 'add'}
          date={pendingCalendarHoliday?.date}
          target={pendingCalendarHoliday?.target}
          holiday={editingCalendarHoliday}
          groupHolidays={holidayRunMembers(holidays, observedHolidays, editingCalendarHoliday)}
          holidayTabs={customTabs}
          allowObservedTab={isAdvancedMode}
          onCancel={() => {
            setPendingCalendarHoliday(null);
            setEditingCalendarHoliday(null);
          }}
          onSubmit={handleCalendarHolidaySubmit}
          onDelete={handleCalendarHolidayDelete}
          observedDates={observedDates}
          onToggleObservance={toggleObservance}
          ptoRoles={ptoRoles}
        />
      </PageShell>
    </>
  );
};

export default Holidays;
