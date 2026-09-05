import { api } from './api';
import type { EmailItem, Paged, ScheduleResponse } from '../types';

export const emailApi = {
  scheduled: (page = 1, limit = 50) =>
    api.get<{ success: boolean; data: Paged<EmailItem> }>('/api/emails/scheduled', { params: { page, limit } }).then((r) => r.data.data),
  sent: (page = 1, limit = 50) =>
    api.get<{ success: boolean; data: Paged<EmailItem> }>('/api/emails/sent', { params: { page, limit } }).then((r) => r.data.data),
  get: (id: string) => api.get<{ success: boolean; data: EmailItem }>(`/api/emails/${id}`).then((r) => r.data.data),
  search: (q: string) =>
    api.get<{ success: boolean; data: { items: EmailItem[]; total: number } }>('/api/emails/search', { params: { q } }).then((r) => r.data.data),
  schedule: (payload: { senderId: string; subject: string; body: string; startTime: string; delaySeconds: number; hourlyLimit: number; recipients: string[] }) =>
    api.post<{ success: boolean; data: ScheduleResponse }>('/api/emails/schedule', payload).then((r) => r.data.data),
};
