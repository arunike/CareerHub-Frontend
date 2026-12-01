import { useEffect, useRef, useState } from 'react';
import dayjs from 'dayjs';
import { Button, Checkbox, Collapse, Col, Form, Input, Row, Select, Space, Typography } from 'antd';
import ModalShell from '../modals/ModalShell';
import ApplicationSelect from '../inputs/ApplicationSelect';
import { suggestEventLink, type EventLinkHint } from '../../api/availability';
import {
  DeleteOutlined,
  EnvironmentOutlined,
  PlusOutlined,
  VideoCameraOutlined,
} from '@ant-design/icons';
import type { FormInstance } from 'antd/es/form';
import type { Event, EventCategory, RecurrenceRule } from '../../types';
import {
  confirmEventDeletion,
  type EventDeleteScope,
} from '../CalendarView/confirmCalendarDeletion';
import CategoryBadge from '../display/CategoryBadge';
import FriendlyTimeInput from '../inputs/FriendlyTimeInput';
import { TIMEZONE_OPTIONS } from '../../lib/timezones';
import IconPicker from '../inputs/IconPicker';
import SpanDateFields from '../CalendarView/SpanDateFields';
import type { SpanEditScope } from '../CalendarView/SpanDateFields';
import { SCROLL_TO_FIRST_ERROR } from '../../constants/formDefaults';

const { Text } = Typography;
const { TextArea } = Input;

const QUICK_DURATIONS = [
  { label: '15m', minutes: 15 },
  { label: '30m', minutes: 30 },
  { label: '45m', minutes: 45 },
  { label: '1h', minutes: 60 },
  { label: '2h', minutes: 120 },
  { label: '3h', minutes: 180 },
];

type EventEditorModalProps = {
  open: boolean;
  editingId: number | null;
  form: FormInstance;
  onCancel: () => void;
  onFinish: (values: any) => void;
  defaultDuration: number;
  categories: EventCategory[];
  newCategoryName: string;
  onNewCategoryNameChange: (value: string) => void;
  newCategoryIcon: string;
  onNewCategoryIconChange: (value: string) => void;
  onCreateCategory: () => Promise<void>;
  locationType: 'in_person' | 'virtual' | 'hybrid';
  onLocationTypeChange: (value: 'in_person' | 'virtual' | 'hybrid') => void;
  recurrenceRule: RecurrenceRule | null;
  onOpenRecurrence: () => void;
  onClearRecurrence: () => void;
  // Every day of the event being edited; empty unless it spans days.
  spanDays?: string[];
  onScopeChange?: (scope: SpanEditScope) => void;
  // The event being edited and how to delete it; the button only shows when both are given.
  event?: Event | null;
  onDelete?: (event: Event, scope: EventDeleteScope) => boolean | void | Promise<boolean | void>;
};

const EventEditorModal = ({
  open,
  editingId,
  form,
  onCancel,
  onFinish,
  defaultDuration,
  categories,
  newCategoryName,
  onNewCategoryNameChange,
  newCategoryIcon,
  onNewCategoryIconChange,
  onCreateCategory,
  locationType,
  onLocationTypeChange,
  recurrenceRule,
  onOpenRecurrence,
  onClearRecurrence,
  spanDays,
  onScopeChange,
  event,
  onDelete,
}: EventEditorModalProps) => {
  const isAllDay = Form.useWatch('is_all_day', form);
  const isMultiDay = Form.useWatch('is_multi_day', form);
  const eventName = Form.useWatch('name', form);
  const linkedApplication = Form.useWatch('application', form);
  const eventDate = Form.useWatch('date', form);
  const [linkHint, setLinkHint] = useState<EventLinkHint | null>(null);
  const [autoLinked, setAutoLinked] = useState<EventLinkHint | null>(null);
  // Removed by hand, so a suggestion never reinstates one.
  const declined = useRef<Set<number>>(new Set());

  useEffect(() => {
    if (linkedApplication || !eventName || eventName.trim().length < 3) {
      setLinkHint(null);
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      void suggestEventLink(
        eventName,
        eventDate ? dayjs(eventDate).format('YYYY-MM-DD') : undefined
      )
        .then((response) => {
          if (active) setLinkHint(response.data.suggestion);
        })
        .catch(() => undefined);
    }, 400);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [eventName, eventDate, linkedApplication]);

  // Applied rather than offered: visible and reversible, so a wrong guess costs one click.
  useEffect(() => {
    if (!linkHint || linkedApplication) return;
    if (declined.current.has(linkHint.application)) return;
    form.setFieldValue('application', linkHint.application);
    setAutoLinked(linkHint);
    setLinkHint(null);
  }, [form, linkHint, linkedApplication]);

  // The user cleared or changed what we applied, so stop proposing it.
  useEffect(() => {
    if (!autoLinked || linkedApplication === autoLinked.application) return;
    declined.current.add(autoLinked.application);
    setAutoLinked(null);
  }, [autoLinked, linkedApplication]);

  return (
    // The same shell as Edit Time Off: one chrome for both, the body is what differs.
    <ModalShell
      isOpen={open}
      title={editingId ? 'Edit Event' : 'Add Event'}
      onClose={onCancel}
      width={576}
      bodyClassName="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6"
      footer={
        <>
          {editingId && event && onDelete && !event.is_locked ? (
            <Button
              danger
              size="large"
              icon={<DeleteOutlined />}
              onClick={() =>
                confirmEventDeletion(event, async (target, scope) => {
                  const deleted = await onDelete(target, scope);
                  if (deleted !== false) onCancel();
                  return deleted;
                })
              }
              className="w-full sm:mr-auto sm:w-auto"
            >
              Delete Event
            </Button>
          ) : null}
          <Button size="large" onClick={onCancel} className="w-full sm:w-auto">
            Cancel
          </Button>
          <Button
            size="large"
            type="primary"
            onClick={() => form.submit()}
            className="w-full sm:w-auto"
          >
            {editingId ? 'Save Event' : 'Add Event'}
          </Button>
        </>
      }
    >
      <Form
        scrollToFirstError={SCROLL_TO_FIRST_ERROR}
        form={form}
        layout="vertical"
        onFinish={onFinish}
      >
        <Form.Item name="name" label="Event Name" rules={[{ required: true }]}>
          <Input placeholder="Team Sync" />
        </Form.Item>

        <SpanDateFields
          form={form}
          isMultiDay={isMultiDay}
          spanDays={spanDays}
          onScopeChange={onScopeChange}
          aside={
            <Form.Item name="timezone" label="Timezone">
              <Select showSearch optionFilterProp="label" options={TIMEZONE_OPTIONS} />
            </Form.Item>
          }
        >
          <Form.Item name="is_all_day" valuePropName="checked" noStyle>
            <Checkbox>All day</Checkbox>
          </Form.Item>
        </SpanDateFields>

        <Row gutter={16}>
          <Col xs={24} sm={12}>
            <Form.Item
              name="start_time"
              label={isMultiDay ? 'Start Time (first day)' : 'Start Time'}
              rules={[{ required: !isAllDay }]}
            >
              <FriendlyTimeInput
                disabled={isAllDay}
                minuteStep={5}
                onChange={(val) => {
                  if (val) {
                    const end = val.add(defaultDuration, 'minute');
                    form.setFieldValue('end_time', end);
                  }
                }}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item
              name="end_time"
              label={isMultiDay ? 'End Time (last day)' : 'End Time'}
              rules={[{ required: !isAllDay }]}
            >
              <FriendlyTimeInput disabled={isAllDay} minuteStep={5} />
            </Form.Item>
          </Col>
        </Row>

        <div className={isMultiDay ? 'hidden' : '-mt-3 mb-5'}>
          <Text type="secondary" className="mb-2 block text-xs">
            Quick duration
          </Text>
          <Space size={[6, 6]} wrap>
            {QUICK_DURATIONS.map((duration) => (
              <Button
                key={duration.minutes}
                type="default"
                size="small"
                disabled={isAllDay}
                className="!min-h-11 !min-w-11 md:!min-h-0 md:!min-w-0"
                onClick={() => {
                  const startTime = form.getFieldValue('start_time');
                  if (startTime) {
                    form.setFieldValue('end_time', startTime.add(duration.minutes, 'minute'));
                  }
                }}
              >
                {duration.label}
              </Button>
            ))}
          </Space>
        </div>

        <Collapse
          ghost
          items={[
            {
              key: 'advanced',
              label: <Text type="secondary">Advanced Options (Category, Location, Linking)</Text>,
              forceRender: true,
              children: (
                <>
                  <Form.Item name="category" label="Category">
                    <Select
                      options={categories.map((c) => ({
                        label: <CategoryBadge category={c} size="sm" />,
                        value: c.id,
                      }))}
                      placeholder="Select Category"
                      dropdownRender={(menu) => (
                        <>
                          {menu}
                          <Space style={{ padding: '0 8px 4px' }}>
                            <Input
                              placeholder="New Category"
                              value={newCategoryName}
                              onChange={(e) => onNewCategoryNameChange(e.target.value)}
                              style={{ width: 120 }}
                            />
                            <IconPicker
                              value={newCategoryIcon}
                              onChange={onNewCategoryIconChange}
                            />
                            <Button type="text" icon={<PlusOutlined />} onClick={onCreateCategory}>
                              Add
                            </Button>
                          </Space>
                        </>
                      )}
                    />
                  </Form.Item>

                  <Form.Item name="location_type" label="Location Type">
                    <Select
                      options={[
                        { label: 'Virtual', value: 'virtual' },
                        { label: 'In Person', value: 'in_person' },
                        { label: 'Hybrid', value: 'hybrid' },
                      ]}
                      onChange={onLocationTypeChange}
                    />
                  </Form.Item>

                  {(locationType === 'virtual' || locationType === 'hybrid') && (
                    <Form.Item name="meeting_link" label="Meeting Link">
                      <Input prefix={<VideoCameraOutlined />} placeholder="https://zoom.us/..." />
                    </Form.Item>
                  )}

                  {(locationType === 'in_person' || locationType === 'hybrid') && (
                    <Form.Item name="location" label="Location">
                      <Input prefix={<EnvironmentOutlined />} placeholder="Address" />
                    </Form.Item>
                  )}

                  <Form.Item label="Recurrence">
                    <Button onClick={onOpenRecurrence}>
                      {recurrenceRule ? `Repeats ${recurrenceRule.frequency}` : 'Set Recurrence'}
                    </Button>
                    {recurrenceRule && (
                      <Button type="text" danger onClick={onClearRecurrence}>
                        Clear
                      </Button>
                    )}
                  </Form.Item>

                  <Form.Item name="application" label="Link Application" className="!mb-2">
                    <ApplicationSelect
                      className="w-full"
                      formatLabel={(a) =>
                        `${a.company_details?.name || 'Unknown'} - ${a.role_title}`
                      }
                    />
                  </Form.Item>
                  {autoLinked && (
                    <div className="mb-5 flex flex-wrap items-center gap-2 rounded-lg bg-emerald-50/70 dark:bg-emerald-500/10 px-3 py-2 text-xs text-slate-600 dark:text-ink-200">
                      <span className="min-w-0">
                        Linked to{' '}
                        <strong className="font-semibold text-slate-800 dark:text-ink-50">
                          {autoLinked.company_name} · {autoLinked.role_title}
                        </strong>{' '}
                        automatically
                        {autoLinked.other_applications > 0 &&
                          ` — ${autoLinked.other_applications} other application${
                            autoLinked.other_applications === 1 ? '' : 's'
                          } at this company, so check it is the right one`}
                      </span>
                      <Button
                        size="small"
                        type="link"
                        className="!h-auto !px-0 !text-xs"
                        onClick={() => form.setFieldValue('application', undefined)}
                      >
                        Unlink
                      </Button>
                    </div>
                  )}
                  {linkHint && (
                    <div className="mb-5 flex flex-wrap items-center gap-2 rounded-lg bg-blue-50/70 dark:bg-blue-500/10 px-3 py-2 text-xs text-slate-600 dark:text-ink-200">
                      <span className="min-w-0">
                        Looks like{' '}
                        <strong className="font-semibold text-slate-800 dark:text-ink-50">
                          {linkHint.company_name} · {linkHint.role_title}
                        </strong>
                        {linkHint.other_applications > 0 &&
                          ` (+${linkHint.other_applications} other at this company)`}
                      </span>
                      <Button
                        size="small"
                        type="link"
                        className="!h-auto !px-0 !text-xs"
                        onClick={() => form.setFieldValue('application', linkHint.application)}
                      >
                        Link it
                      </Button>
                    </div>
                  )}

                  <Form.Item name="notes" label="Notes">
                    <TextArea rows={3} />
                  </Form.Item>
                </>
              ),
            },
          ]}
        />
      </Form>
    </ModalShell>
  );
};

export default EventEditorModal;
