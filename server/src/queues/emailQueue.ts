import { Queue, QueueEvents } from 'bullmq';
import { redisConnection } from '../config/redis';

export const EMAIL_QUEUE_NAME = 'email-send';

export const emailQueue = new Queue(EMAIL_QUEUE_NAME, {
  connection: redisConnection as any,
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: 'exponential', delay: 10_000 },
    removeOnComplete: 1000,
    removeOnFail: 5000,
  },
});

export const emailQueueEvents = new QueueEvents(EMAIL_QUEUE_NAME, { connection: redisConnection.duplicate() as any });

export interface EmailJobData {
  emailId: string;
  userId: string;
  senderId: string;
}

/** Idempotent enqueue: deterministic jobId = email.id. Returns BullMQ job id. */
export async function enqueueEmailJob(emailId: string, userId: string, senderId: string, delayMs: number): Promise<string> {
  const job = await emailQueue.add('send-email', { emailId, userId, senderId } as EmailJobData, {
    jobId: emailId,
    delay: Math.max(0, delayMs),
  });
  return job.id as string;
}
