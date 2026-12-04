import type {
  BookingIntakeQuestion,
  Event,
  Holiday,
  PublicBooking,
  RecurrenceRule,
  ShareLink,
  UserSettings,
} from '../types';
import api from './client';

export const getEvents = (
  startDateOrParams?:
    | string
    | {
        start_date?: string;
        end_date?: string;
        include_instances?: boolean;
        application?: number;
        page?: number;
        page_size?: number;
      },
  endDate?: string
) => {
  if (typeof startDateOrParams === 'object' && startDateOrParams !== null) {
    return api.get('/events/', { params: startDateOrParams });
  }
  return api.get('/events/', {
    params: {
      start_date: startDateOrParams,
      end_date: endDate,
    },
  });
};

export const getEventFeed = (params?: {
  page?: number;
  page_size?: number;
  year?: number | 'all';
  category?: number | 'ALL';
  search?: string;
  start_date?: string;
  end_date?: string;
  sort_by?: 'date' | 'duration';
  sort_order?: 'asc' | 'desc';
}) => api.get('/events/feed/', { params });

export const createEvent = (data: Partial<Event>, params?: Record<string, unknown>) =>
  api.post('/events/', data, { params });
export const deleteEvent = (id: number) => api.delete(`/events/${id}/`);
export const updateEvent = (id: number, data: Partial<Event>, params?: Record<string, unknown>) =>
  api.patch(`/events/${id}/`, data, { params });

export const getHolidays = () => api.get('/holidays/');
export const getObservedHolidays = (year?: number) =>
  api.get('/holidays/observed/', { params: typeof year === 'number' ? { year } : undefined });
export const createHoliday = (data: Partial<Holiday>) => api.post('/holidays/', data);
export const updateHoliday = (id: number, data: Partial<Holiday>) =>
  api.patch(`/holidays/${id}/`, data);
export const deleteHoliday = (id: number) => api.delete(`/holidays/${id}/`);

export const getAvailability = (startDate?: string, timezone?: string, weeks?: number) =>
  api.get('/availability/generate/', { params: { start_date: startDate, timezone, weeks } });
export const createOverride = (data: { date: string; availability_text: string }) =>
  api.post('/overrides/', data);

export const importData = (formData: FormData) =>
  api.post('/import/', formData, { headers: { 'Content-Type': undefined } });

export const getCategories = () => api.get('/categories/');
export const createCategory = (data: { name: string; color: string; icon?: string }) =>
  api.post('/categories/', data);
export const updateCategory = (
  id: number,
  data: { name: string; color: string; icon?: string; is_locked?: boolean }
) => api.put(`/categories/${id}/`, data);
export const patchCategory = (
  id: number,
  data: Partial<{ name: string; color: string; icon: string; is_locked: boolean }>
) => api.patch(`/categories/${id}/`, data);
export const deleteCategory = (id: number) => api.delete(`/categories/${id}/`);

export const getUserSettings = () => api.get('/user-settings/current/');
export const updateUserSettings = (data: Partial<UserSettings> | FormData) =>
  api.put('/user-settings/current/', data);
export const requestAIProviderChatCompletion = (data: {
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  temperature?: number;
}) => api.post('/user-settings/ai-provider/chat-completions/', data);

export const setRecurrence = (eventId: number, recurrenceRule: RecurrenceRule) =>
  api.post(`/events/${eventId}/set_recurrence/`, { recurrence_rule: recurrenceRule });
export const updateRecurringSeries = (eventId: number, updates: Partial<Event>) =>
  api.put(`/events/${eventId}/update_series/`, updates);
export const deleteRecurringSeries = (eventId: number) =>
  api.delete(`/events/${eventId}/delete_series/`);
export const deleteRecurringInstance = (eventId: number, date: string) =>
  api.post(`/events/${eventId}/delete_instance/`, { date });

export const getCurrentShareLink = () =>
  api.get<{ active: ShareLink | null }>('/share-links/current/');
export const getShareLinks = () => api.get<ShareLink[]>('/share-links/');
export const generateShareLink = (data: {
  title?: string;
  host_display_name?: string;
  host_email?: string;
  public_note?: string;
  duration_days?: number;
  booking_block_minutes?: number;
  buffer_minutes?: number;
  max_bookings_per_day?: number;
  allow_reschedule_cancel?: boolean;
  reschedule_cancel_deadline_hours?: number;
  intake_questions?: BookingIntakeQuestion[];
}) => api.post<ShareLink>('/share-links/generate/', data);
export const deactivateShareLink = () => api.post('/share-links/deactivate/');
export const deactivateSpecificShareLink = (id: number) =>
  api.post<ShareLink>(`/share-links/${id}/deactivate_link/`);
export const deleteShareLink = (id: number) => api.delete(`/share-links/${id}/`);
export const updateShareLink = (id: number, data: Partial<ShareLink>) =>
  api.patch<ShareLink>(`/share-links/${id}/`, data);
export const getPublicBookings = () => api.get<PublicBooking[]>('/share-links/bookings/');
export const deletePublicBooking = (id: number) => api.delete(`/public-bookings/${id}/`);
export const updatePublicBooking = (id: number, data: Partial<PublicBooking>) =>
  api.patch<PublicBooking>(`/public-bookings/${id}/`, data);
export const cancelHostPublicBooking = (id: number, cancelReason?: string) =>
  api.post<{ message: string; booking: PublicBooking }>(`/public-bookings/${id}/cancel/`, {
    cancel_reason: cancelReason?.trim() || 'Canceled by host.',
  });
export const getPublicBookingSlots = (
  uuid: string,
  date?: string,
  timezone: string = 'PT',
  bookingUuid?: string
) =>
  api.get<{
    title: string;
    host_display_name?: string;
    host_email?: string;
    host_profile_picture?: string;
    public_note?: string;
    expires_at: string;
    timezone: string;
    booking_block_minutes: number;
    buffer_minutes: number;
    max_bookings_per_day: number;
    allow_reschedule_cancel: boolean;
    reschedule_cancel_deadline_hours: number;
    intake_questions: BookingIntakeQuestion[];
    days: Array<{
      date: string;
      day_name: string;
      readable_date: string;
      slots: Array<{ start_time: string; end_time: string; label: string }>;
    }>;
  }>(`/booking/${uuid}/slots/`, { params: { date, timezone, booking_uuid: bookingUuid } });
export const createPublicBooking = (
  uuid: string,
  data: {
    name: string;
    email: string;
    date: string;
    start_time: string;
    end_time: string;
    timezone?: string;
    notes?: string;
    intake_answers?: Record<string, string>;
  }
) => api.post(`/booking/${uuid}/book/`, data);

export const getPublicBookingDetails = (uuid: string, bookingUuid: string) =>
  api.get<{ booking: PublicBooking; share_link: ShareLink }>(
    `/booking/${uuid}/manage/${bookingUuid}/details/`
  );
export const reschedulePublicBooking = (
  uuid: string,
  bookingUuid: string,
  data: { date: string; start_time: string; end_time: string; timezone?: string }
) =>
  api.post<{ message: string; booking: PublicBooking }>(
    `/booking/${uuid}/manage/${bookingUuid}/reschedule/`,
    data
  );
export const cancelPublicBooking = (uuid: string, bookingUuid: string, cancelReason?: string) =>
  api.post<{ message: string; booking: PublicBooking }>(
    `/booking/${uuid}/manage/${bookingUuid}/cancel/`,
    { cancel_reason: cancelReason?.trim() || '' }
  );

export const exportEvents = (format: string = 'csv') =>
  api.get('/events/export/', { params: { fmt: format }, responseType: 'blob' });
export const exportHolidays = (format: string = 'csv') =>
  api.get('/holidays/export/', { params: { fmt: format }, responseType: 'blob' });
export const exportAccountData = (format: 'json' | 'zip' = 'json') =>
  api.get('/user-settings/account-export/', { params: { fmt: format }, responseType: 'blob' });
export const restoreAccountBackup = (formData: FormData) =>
  api.post('/user-settings/restore-backup/', formData, { headers: { 'Content-Type': undefined } });
export const deleteAccount = (confirm: 'DELETE') =>
  api.delete<{
    message: string;
    grace_days: number;
    account_deletion_requested_at: string;
    account_deletion_scheduled_for: string;
  }>('/user-settings/account/', { data: { confirm } });

export interface EventLinkSuggestion {
  event: number;
  event_name: string;
  event_date: string | null;
  application: number;
  company_name: string;
  role_title: string;
  application_status: string;
  other_applications: number;
  confidence: 'high' | 'medium' | 'low';
}

export const getEventLinkSuggestions = () =>
  api.get<{ suggestions: EventLinkSuggestion[]; unlinked_total: number }>(
    '/events/link-suggestions/'
  );

export const applyEventLinks = (links: Array<{ event: number; application: number }>) =>
  api.post<{ linked: number; requested: number }>('/events/apply-links/', { links });

export interface EventLinkHint {
  application: number;
  company_name: string;
  role_title: string;
  application_status: string;
  other_applications: number;
}

export const suggestEventLink = (title: string, date?: string) =>
  api.get<{ suggestion: EventLinkHint | null }>('/events/suggest-link/', {
    params: { title, date },
  });
