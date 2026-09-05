import { api } from './api';
import type { Sender } from '../types';

export const senderApi = {
  list: () => api.get<{ success: boolean; data: Sender[] }>('/api/senders').then((r) => r.data.data),
};

export const slackApi = {
  status: () => api.get<{ success: boolean; data: { connected: boolean; workspaceName?: string } }>('/api/slack/status').then((r) => r.data.data),
  disconnect: () => api.post('/api/slack/disconnect').then((r) => r.data),
  connectUrl: () => `${(import.meta as any).env?.VITE_BACKEND_URL || 'http://localhost:5000'}/api/slack/connect`,
};
