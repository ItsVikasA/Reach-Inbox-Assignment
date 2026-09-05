import crypto from 'crypto';
import { prisma } from '../config/prisma';
import { logger } from '../config/logger';
import { env } from '../config/env';
import { enqueueEmailJob } from '../queues/emailQueue';
import { parseRecipientList } from '../utils/emailValidator';
import { indexEmailDoc } from '../integrations/elasticsearch/emailIndex';

export interface ScheduleInput {
  userId: string;
  senderId: string;
  subject: string;
  body: string;
  startTime: string;
  delaySeconds: number;
  hourlyLimit: number;
  recipients: string[];
}

export async function scheduleEmails(input: ScheduleInput) {
  const sender = await prisma.sender.findFirst({ where: { id: input.senderId, userId: input.userId } });
  if (!sender) {
    const err: any = new Error('Sender not found');
    err.status = 403;
    throw err;
  }

  const start = new Date(input.startTime);
  if (Number.isNaN(start.getTime())) {
    const err: any = new Error('Invalid startTime');
    err.status = 400;
    throw err;
  }

  const minDelay = env.DEFAULT_EMAIL_DELAY_SECONDS;
  const delaySeconds = Math.max(input.delaySeconds ?? 2, minDelay);
  const hourlyLimit = input.hourlyLimit && input.hourlyLimit > 0 ? input.hourlyLimit : env.DEFAULT_MAX_EMAILS_PER_HOUR;

  const parsed = parseRecipientList(input.recipients);
  if (parsed.valid.length === 0) {
    const err: any = new Error('No valid recipient email addresses');
    err.status = 400;
    throw err;
  }

  const batchId = crypto.randomUUID();
  const created: { id: string; recipient: string; scheduledAt: Date }[] = [];

  // Create DB rows first (durable), then enqueue BullMQ delayed jobs with deterministic jobId = email.id.
  for (let i = 0; i < parsed.valid.length; i++) {
    const recipient = parsed.valid[i];
    const scheduledAt = new Date(start.getTime() + i * delaySeconds * 1000);
    const email = await prisma.email.create({
      data: {
        userId: input.userId,
        senderId: sender.id,
        recipient,
        subject: input.subject,
        body: input.body,
        scheduledAt,
        status: 'SCHEDULED',
        delaySeconds,
        hourlyLimit,
      },
    });
    const delayMs = Math.max(0, scheduledAt.getTime() - Date.now());
    try {
      const jobId = await enqueueEmailJob(email.id, input.userId, sender.id, delayMs);
      await prisma.email.update({ where: { id: email.id }, data: { bullJobId: jobId } });
    } catch (err: any) {
      // Duplicate job (same deterministic id) => treat as already scheduled.
      if (err?.code === 'OJID' || String(err?.message || '').includes('JobId')) {
        logger.warn({ emailId: email.id }, 'Duplicate BullMQ jobId, keeping existing job');
        await prisma.email.update({ where: { id: email.id }, data: { bullJobId: email.id } });
      } else {
        // Keep DB row; startup reconciliation will enqueue missing jobs (no cron).
        logger.error({ err, emailId: email.id }, 'Enqueue failed; reconciliation will retry at startup');
      }
    }
    created.push({ id: email.id, recipient, scheduledAt });
    void indexEmailDoc({
      id: email.id,
      userId: input.userId,
      senderId: sender.id,
      recipient,
      subject: input.subject,
      body: input.body,
      status: 'SCHEDULED',
      scheduledAt: scheduledAt.toISOString(),
      createdAt: new Date().toISOString(),
    });
  }

  logger.info({ batchId, count: created.length }, 'Emails scheduled');
  return {
    batchId,
    scheduled: created.length,
    startTime: start.toISOString(),
    delaySeconds,
    hourlyLimit,
    total: parsed.total,
    valid: parsed.valid.length,
    invalid: parsed.invalid,
    duplicatesRemoved: parsed.duplicatesRemoved,
  };
}
