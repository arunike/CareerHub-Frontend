import { useEffect, useState } from 'react';
import { Form } from 'antd';
import dayjs from 'dayjs';
import { useEventSave } from '../Events/useEventSave';
import type { MessageInstance } from 'antd/es/message/interface';
import {
  createCategory,
  createHoliday,
  deleteEvent,
  deleteHoliday,
  deleteRecurringInstance,
  deleteRecurringSeries,
  getCategories,
  getEvents,
  getObservedHolidays,
  getHolidays,
  updateEvent,
  updateHoliday,
} from '../../api';
import { useSpanScope } from '../Events/useSpanScope';
import type {} from '../../components/CalendarView/SpanDateFields';
import type { Event, EventCategory, Holiday, HolidayTab, RecurrenceRule } from '../../types';
import type { CalendarHolidayTarget } from '../../components/CalendarView/types';
import type { CalendarHolidayFormValues } from '../../components/CalendarView/CalendarHolidayModal';
import type { EventDeleteScope } from '../../components/CalendarView/confirmCalendarDeletion';
import type { CalendarDragItem } from '../../components/CalendarView/CalendarDayContent';
import {
  confirmEventMove,
  confirmHolidayMove,
} from '../../components/CalendarView/confirmCalendarMove';
import { buildEventMovePatch } from '../../components/CalendarView/utils';
import { normalizeTimeZone } from '../../lib/timezones';
import { getErrorMessage } from '../../utils/Availability/availabilityFormTypes';
import {
  buildHolidayRangePayloads,
  holidayRunMembers,
  planHolidayGroupEdit,
} from '../../utils/Holidays/holidayGrouping';

export const useAvailabilityCalendar = ({
  timezone,
  messageApi,
}: {
  timezone: string;
  messageApi: MessageInstance;
}) => {
  const [eventForm] = Form.useForm();
  const [events, setEvents] = useState<Event[]>([]);
  const [calendarLoading, setCalendarLoading] = useState(true);
  const [calendarLoadError, setCalendarLoadError] = useState(false);
  const [customHolidays, setCustomHolidays] = useState<Holiday[]>([]);
  const [observedHolidays, setObservedHolidays] = useState<Holiday[]>([]);
  const [holidayTabs] = useState<HolidayTab[]>([]);
  const [categories, setCategories] = useState<EventCategory[]>([]);
  const [viewingEvent, setViewingEvent] = useState<Event | null>(null);
  const [isEventFormOpen, setIsEventFormOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  // The event itself, since deleting one occurrence of a series needs its date, not just its id.
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const [showRecurrenceModal, setShowRecurrenceModal] = useState(false);
  const [recurrenceRule, setRecurrenceRule] = useState<RecurrenceRule | null>(null);
  const [locationType, setLocationType] = useState<'in_person' | 'virtual' | 'hybrid'>('virtual');
  const [defaultDuration] = useState(60);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryIcon, setNewCategoryIcon] = useState('tag');
  const [pendingHolidayAdd, setPendingHolidayAdd] = useState<{
    date: Date;
    target: CalendarHolidayTarget;
  } | null>(null);
  const [editingHoliday, setEditingHoliday] = useState<Holiday | null>(null);

  const fetchCalendarData = async () => {
    setCalendarLoading(true);
    setCalendarLoadError(false);
    try {
      const [eventsResp, holidaysResp, fedResp, categoriesResp] = await Promise.all([
        getEvents(),
        getHolidays(),
        getObservedHolidays(),
        getCategories(),
      ]);
      setEvents(eventsResp.data);
      setCustomHolidays(holidaysResp.data);
      setObservedHolidays(fedResp.data);
      setCategories(categoriesResp.data);
    } catch (error) {
      setCalendarLoadError(true);
      messageApi.error('Failed to fetch calendar data');
      console.error('Failed to fetch calendar data', error);
    } finally {
      setCalendarLoading(false);
    }
  };
  const handleCalendarItemDrop = (item: CalendarDragItem, day: Date) => {
    const nextDate = dayjs(day).format('YYYY-MM-DD');
    if (item.kind === 'event') {
      if (nextDate === item.event.date) return;
      confirmEventMove(item.event, day, async (event) => {
        try {
          await updateEvent(event.id, buildEventMovePatch(event, day));
          messageApi.success(`Moved "${event.name}" to ${dayjs(day).format('MMM D, YYYY')}`);
          await fetchCalendarData();
        } catch (error) {
          console.error('Failed to move event', error);
          messageApi.error(getErrorMessage(error, 'Could not move the event'));
        }
      });
      return;
    }
    if (nextDate === item.holiday.date) return;
    confirmHolidayMove(item.holiday, day, async (holiday) => {
      try {
        await updateHoliday(holiday.id, { date: nextDate });
        messageApi.success(
          `Moved "${holiday.description || 'time off'}" to ${dayjs(day).format('MMM D, YYYY')}`
        );
        await fetchCalendarData();
      } catch (error) {
        console.error('Failed to move time off', error);
        messageApi.error(getErrorMessage(error, 'Could not move the time off'));
      }
    });
  };
  // The same owner the other two pages use, so a run of days behaves identically everywhere.
  const { spanEditDays, beginSpanEdit, onScopeChange, saveWithScope } = useSpanScope({
    events,
    editingId: editingEventId,
    form: eventForm,
    messageApi,
    onSaved: () => {
      setIsEventFormOpen(false);
      void fetchCalendarData();
    },
  });

  // The calendar opens the editor directly rather than a read-only card first.
  const handleCalendarEventSelect = (event: Event, day?: Date) => {
    beginSpanEdit(event, day ? dayjs(day).format('YYYY-MM-DD') : undefined);
    handleEventEdit(event);
  };

  const handleEventEdit = (event: Event) => {
    setViewingEvent(null);
    setEditingEventId(event.id);
    setEditingEvent(event);
    setIsEventFormOpen(true);
    setRecurrenceRule((event.recurrence_rule as RecurrenceRule) || null);
    setLocationType(event.location_type || 'virtual');

    eventForm.setFieldsValue({
      name: event.name,
      date: dayjs(event.date),
      start_time: dayjs(event.start_time, 'HH:mm:ss'),
      end_time: dayjs(event.end_time, 'HH:mm:ss'),
      is_all_day: Boolean(event.is_all_day),
      is_multi_day: Boolean(event.end_date && event.end_date !== event.date),
      end_date: event.end_date ? dayjs(event.end_date) : null,
      timezone: normalizeTimeZone(event.timezone || timezone),
      category: event.category,
      location_type: event.location_type || 'virtual',
      location: event.location,
      meeting_link: event.meeting_link,
      notes: event.notes,
      application: event.application,
    });
  };

  const handleCalendarEventDelete = async (event: Event, scope: EventDeleteScope) => {
    try {
      if (event.is_virtual && event.parent_event) {
        if (scope === 'instance') {
          await deleteRecurringInstance(event.parent_event, event.date);
        } else {
          await deleteRecurringSeries(event.parent_event);
        }
      } else {
        await deleteEvent(event.id);
      }
      messageApi.success('Event deleted');
      setViewingEvent(null);
      await fetchCalendarData();
      return true;
    } catch (error) {
      messageApi.error(getErrorMessage(error, 'Failed to delete event'));
      console.error(error);
      return false;
    }
  };

  const handleCalendarAddEvent = (date: Date) => {
    const now = dayjs();
    const roundedMinute = Math.ceil(now.minute() / 5) * 5;
    const start =
      roundedMinute === 60
        ? now.add(1, 'hour').minute(0).second(0)
        : now.minute(roundedMinute).second(0);

    setViewingEvent(null);
    setEditingEventId(null);
    setEditingEvent(null);
    setRecurrenceRule(null);
    setLocationType('virtual');
    setIsEventFormOpen(true);
    eventForm.resetFields();
    eventForm.setFieldsValue({
      date: dayjs(date),
      start_time: start,
      end_time: start.add(defaultDuration, 'minute'),
      timezone: normalizeTimeZone(timezone),
      location_type: 'virtual',
    });
  };

  const handleCalendarAddHoliday = (date: Date, target: CalendarHolidayTarget) => {
    setEditingHoliday(null);
    setPendingHolidayAdd({ date, target });
  };

  const handleCalendarHolidaySelect = (holiday: Holiday) => {
    setPendingHolidayAdd(null);
    setEditingHoliday(holiday);
  };

  const handleCalendarHolidayDelete = async (holiday: Holiday) => {
    if (!holiday.id) return false;
    try {
      await deleteHoliday(holiday.id);
      messageApi.success('Time off deleted');
      setEditingHoliday(null);
      await fetchCalendarData();
      return true;
    } catch (error) {
      messageApi.error(getErrorMessage(error, 'Failed to delete time off'));
      console.error(error);
      return false;
    }
  };

  const { submit: handleEventFormFinish } = useEventSave({
    events,
    editingId: editingEventId,
    recurrenceRule,
    messageApi,
    onSaved: () => {
      setIsEventFormOpen(false);
      void fetchCalendarData();
    },
    saveWithScope,
  });

  const handleHolidayFormFinish = async (values: CalendarHolidayFormValues) => {
    try {
      if (editingHoliday) {
        const result = planHolidayGroupEdit(
          holidayRunMembers(customHolidays, observedHolidays, editingHoliday),
          values,
          editingHoliday.description
        );
        if (!result) return;
        if (!result.ok) {
          messageApi.error(
            result.reason === 'occupied'
              ? 'Another day of this trip is already on that date'
              : 'End date must be after start date'
          );
          return;
        }
        const { plan } = result;
        await Promise.all([
          ...plan.update.map(({ id, patch }) => updateHoliday(id, patch)),
          ...plan.create.map((payload) => createHoliday(payload)),
          ...plan.deleteIds.map((id) => deleteHoliday(id)),
        ]);
        messageApi.success(
          plan.create.length || plan.deleteIds.length
            ? `Time off now covers ${plan.update.length + plan.create.length} days`
            : 'Time off updated'
        );
      } else if (pendingHolidayAdd) {
        const payloads = buildHolidayRangePayloads(
          values,
          dayjs(pendingHolidayAdd.date),
          pendingHolidayAdd.target.label
        );
        if (!payloads) {
          messageApi.error('End date must be after start date');
          return;
        }
        await Promise.all(payloads.map((payload) => createHoliday(payload)));
        messageApi.success(
          payloads.length > 1 ? `Time off added for ${payloads.length} days` : 'Time off added'
        );
      }

      setPendingHolidayAdd(null);
      setEditingHoliday(null);
      await fetchCalendarData();
    } catch (error) {
      messageApi.error(editingHoliday ? 'Failed to update time off' : 'Failed to create time off');
      console.error(error);
    }
  };

  const handleCreateEventCategory = async () => {
    if (!newCategoryName.trim()) return;

    await createCategory({
      name: newCategoryName.trim(),
      color: '#2563eb',
      icon: newCategoryIcon,
    });
    setNewCategoryName('');
    setNewCategoryIcon('tag');
    const categoriesResp = await getCategories();
    setCategories(categoriesResp.data);
  };
  useEffect(() => {
    fetchCalendarData();
    // Loaded once; the calendar refetches through its own handlers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    eventForm,
    events,
    calendarLoading,
    calendarLoadError,
    customHolidays,
    observedHolidays,
    holidayTabs,
    categories,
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
    locationType,
    setLocationType,
    defaultDuration,
    newCategoryName,
    setNewCategoryName,
    newCategoryIcon,
    setNewCategoryIcon,
    pendingHolidayAdd,
    setPendingHolidayAdd,
    editingHoliday,
    setEditingHoliday,
    fetchCalendarData,
    handleCalendarItemDrop,
    handleCalendarEventSelect,
    handleEventEdit,
    spanEditDays,
    onSpanScopeChange: onScopeChange,
    handleCalendarEventDelete,
    handleCalendarAddEvent,
    handleCalendarAddHoliday,
    handleCalendarHolidaySelect,
    handleCalendarHolidayDelete,
    handleEventFormFinish,
    handleHolidayFormFinish,
    handleCreateEventCategory,
  };
};
