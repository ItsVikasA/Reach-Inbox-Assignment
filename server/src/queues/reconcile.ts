import { prisma } from '../config/prisma';
import { emailQueue } from '../queues/emailQueue';
import { logger } from '../config/logger';
import { enqueueEmailJob } from '../queues/emailQueue';

/**
 * One-time startup reconciliation (NOT cron): finds SCHEDULED/PROCESSING emails
 * lacking a valid BullMQ job and re-enqueues them idempotently.
 */
export async function reconcileQueueOnStartup(): Promise<number> {
  const pending = await prisma.email.findMany({
    where: { status: { in: ['SCHEDULED', 'PROCESSING'] } },
    select: { id: true, userId: true, senderId: true, scheduledAt: true, bullJobId: true },
    take: 5000,
  });
  let restored = 0;
  for (const e of pending) {
    try {
      const jobId = e.bullJobId || e.id;
      const existing = await emailQueue.getJob(jobId);
      if (existing) continue;
      const delayMs = Math.max(0, e.scheduledAt.getTime() - Date.now());
      const newId = await enqueueEmailJob(e.id, e.userId, e.senderId, delayMs);
      await prisma.email.update({ where: { id: e.id }, data: { bullJobId: newId, status: 'SCHEDULED' } });
      restored += 1;
    } catch (err) {
      logger.error({ err, emailId: e.id }, 'Reconciliation enqueue failed');
    }
  }
  if (restored > 0) logger.info({ restored }, 'Startup reconciliation restored jobs');
  return restored;
}
