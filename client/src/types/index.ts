export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
}

export interface Sender {
  id: string;
  email: string;
  displayName?: string | null;
  isActive?: boolean;
}

export type EmailStatus = 'SCHEDULED' | 'PROCESSING' | 'SENT' | 'FAILED';

export interface EmailItem {
  id: string;
  recipient: string;
  subject: string;
  body: string;
  status: EmailStatus;
  scheduledAt: string;
  sentAt?: string | null;
  previewUrl?: string | null;
  messageId?: string | null;
  errorMessage?: string | null;
  senderId: string;
  senderEmail?: string;
  createdAt: string;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface ScheduleResponse {
  batchId: string;
  scheduled: number;
  startTime: string;
  delaySeconds: number;
  hourlyLimit: number;
  total: number;
  valid: number;
  invalid: string[];
  duplicatesRemoved: number;
}
