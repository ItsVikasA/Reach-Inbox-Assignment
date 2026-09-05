import { api } from './api';
import type { User } from '../types';

export const authApi = {
  me: () => api.get<{ success: boolean; data: User }>('/api/auth/me').then((r) => r.data.data),
  logout: () => api.post('/api/auth/logout').then((r) => r.data),
  googleUrl: () => `${(import.meta as any).env?.VITE_BACKEND_URL || 'http://localhost:5000'}/api/auth/google`,
};
