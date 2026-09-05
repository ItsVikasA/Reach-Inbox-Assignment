import { prisma } from './config/prisma';
import { redis } from './config/redis';
import { esClient, ensureEmailIndex } from './config/elasticsearch';
import { logger } from './config/logger';
import { reconcileQueueOnStartup } from './queues/reconcile';
import { startWorker } from './workers/emailWorker';

async function main() {
  try {
    await prisma.$connect();
    await redis.ping();
    try {
      await esClient.ping();
      await ensureEmailIndex();
    } catch (err) {
      logger.warn({ err }, 'Elasticsearch unavailable in worker, continuing');
    }
    await reconcileQueueOnStartup();
  } catch (err) {
    logger.error({ err }, 'Worker startup checks failed');
  }
  startWorker();
  logger.info('Standalone worker running (Ctrl+C to stop)');
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
