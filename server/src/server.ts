import { createApp } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { prisma } from './config/prisma';
import { redis } from './config/redis';
import { esClient, ensureEmailIndex } from './config/elasticsearch';
import { reconcileQueueOnStartup } from './queues/reconcile';
import { emailProviderName } from './integrations/smtp/mailer';
import { startWorker } from './workers/emailWorker';

async function main() {
  logger.info('Validating environment...');
  logger.info({ emailProvider: emailProviderName() }, 'Email delivery mode');

  // Verify infra (Postgres / Redis / Elasticsearch) for /api/health + startup logs.
  try {
    await prisma.$connect();
    logger.info('PostgreSQL connected');
  } catch (err) {
    logger.error({ err }, 'PostgreSQL connection failed');
  }
  try {
    await redis.ping();
    logger.info('Redis connected');
  } catch (err) {
    logger.error({ err }, 'Redis connection failed');
  }
  try {
    await esClient.ping();
    await ensureEmailIndex();
    logger.info('Elasticsearch connected');
  } catch (err) {
    logger.error({ err }, 'Elasticsearch connection failed (search will fall back until available)');
  }

  // One-time idempotent reconciliation (NOT cron): re-enqueue DB rows missing BullMQ jobs.
  try {
    await reconcileQueueOnStartup();
  } catch (err) {
    logger.error({ err }, 'Startup reconciliation failed');
  }

  // Run the worker in-process so `npm run dev` alone processes jobs.
  // A separate `npm run worker` process can also run for multi-worker setups.
  try {
    startWorker();
  } catch (err) {
    logger.error({ err }, 'Failed to start embedded worker');
  }

  const app = createApp();
  app.listen(env.PORT, () => {
    logger.info(`Backend listening on http://localhost:${env.PORT}`);
    logger.info(`Bull Board at http://localhost:${env.PORT}/admin/queues`);
  });
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
