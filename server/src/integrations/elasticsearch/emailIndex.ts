import { esClient, ES_INDEX } from '../../config/elasticsearch';
import { logger } from '../../config/logger';

export interface EmailDoc {
  id: string;
  userId: string;
  senderId: string;
  recipient: string;
  subject: string;
  body: string;
  status: string;
  scheduledAt: string;
  sentAt?: string | null;
  createdAt: string;
}

export async function indexEmailDoc(doc: EmailDoc): Promise<void> {
  try {
    await esClient.index({ index: ES_INDEX, id: doc.id, document: doc, refresh: false });
  } catch (err) {
    logger.error({ err, emailId: doc.id }, 'Elasticsearch indexing failed');
  }
}

export async function updateEmailDoc(id: string, partial: Partial<EmailDoc>): Promise<void> {
  try {
    await esClient.update({ index: ES_INDEX, id, doc: partial, doc_as_upsert: true, refresh: false });
  } catch (err) {
    logger.error({ err, emailId: id }, 'Elasticsearch update failed');
  }
}

export async function searchEmailDocs(userId: string, q: string, size = 50): Promise<string[]> {
  const query = q?.trim() || '';
  const res = await esClient.search({
    index: ES_INDEX,
    size,
    query: query
      ? {
          bool: {
            filter: [{ term: { userId } }],
            must: [
              {
                multi_match: {
                  query,
                  fields: ['recipient^3', 'subject^2', 'body'],
                },
              },
            ],
          },
        }
      : { term: { userId } },
    sort: [{ createdAt: { order: 'desc' } }],
  });
  return res.hits.hits.map((h) => h._id as string);
}
