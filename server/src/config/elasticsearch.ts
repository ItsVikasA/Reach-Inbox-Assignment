import { Client } from '@elastic/elasticsearch';
import { env } from './env';
import { logger } from './logger';

export const esClient = new Client({ node: env.ELASTICSEARCH_URL });
export const ES_INDEX = env.ELASTICSEARCH_INDEX;

export async function ensureEmailIndex(): Promise<void> {
  try {
    const exists = await esClient.indices.exists({ index: ES_INDEX });
    if (exists) return;
    await esClient.indices.create({
      index: ES_INDEX,
      mappings: {
        properties: {
          id: { type: 'keyword' },
          userId: { type: 'keyword' },
          senderId: { type: 'keyword' },
          recipient: { type: 'text', fields: { keyword: { type: 'keyword' } } },
          subject: { type: 'text' },
          body: { type: 'text' },
          status: { type: 'keyword' },
          scheduledAt: { type: 'date' },
          sentAt: { type: 'date' },
          createdAt: { type: 'date' },
        },
      },
    });
    logger.info({ index: ES_INDEX }, 'Elasticsearch index created');
  } catch (err) {
    logger.error({ err }, 'Failed to ensure Elasticsearch index');
    throw err;
  }
}
