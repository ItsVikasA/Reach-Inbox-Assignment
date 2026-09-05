import { z } from 'zod';

export const scheduleEmailsSchema = z.object({
  senderId: z.string().min(1),
  subject: z.string().min(1).max(500),
  body: z.string().min(1).max(100000),
  startTime: z.string().min(1, 'startTime is required'),
  delaySeconds: z.coerce.number().int().min(0).max(3600).default(2),
  hourlyLimit: z.coerce.number().int().min(1).max(10000).default(200),
  recipients: z.array(z.string()).min(1).max(5000),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().optional(),
});
