import { Response } from 'express';
import { prisma } from '../config/prisma';
import { AuthRequest } from '../middleware/requireAuth';
import { scheduleEmailsSchema, paginationSchema } from '../schemas/emailSchemas';
import { scheduleEmails } from '../services/emailService';
import { searchEmailDocs } from '../integrations/elasticsearch/emailIndex';

function toDto(e: any) {
  return {
    id: e.id,
    recipient: e.recipient,
    subject: e.subject,
    body: e.body,
    status: e.status,
    scheduledAt: e.scheduledAt,
    sentAt: e.sentAt,
    previewUrl: e.previewUrl,
    messageId: e.messageId,
    errorMessage: e.errorMessage,
    senderId: e.senderId,
    senderEmail: e.sender?.email,
    createdAt: e.createdAt,
  };
}

export async function schedule(req: AuthRequest, res: Response) {
  const parsed = scheduleEmailsSchema.parse(req.body);
  const result = await scheduleEmails({ userId: req.userId!, ...parsed });
  return res.status(201).json({ success: true, data: result });
}

export async function listScheduled(req: AuthRequest, res: Response) {
  const { page, limit } = paginationSchema.parse(req.query);
  const where = { userId: req.userId!, status: { in: ['SCHEDULED', 'PROCESSING'] as any } };
  const [total, items] = await Promise.all([
    prisma.email.count({ where }),
    prisma.email.findMany({ where, include: { sender: true }, orderBy: { scheduledAt: 'asc' }, skip: (page - 1) * limit, take: limit }),
  ]);
  return res.json({ success: true, data: { items: items.map(toDto), total, page, limit } });
}

export async function listSent(req: AuthRequest, res: Response) {
  const { page, limit } = paginationSchema.parse(req.query);
  const where = { userId: req.userId!, status: 'SENT' as any };
  const [total, items] = await Promise.all([
    prisma.email.count({ where }),
    prisma.email.findMany({ where, include: { sender: true }, orderBy: { sentAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
  ]);
  return res.json({ success: true, data: { items: items.map(toDto), total, page, limit } });
}

export async function getById(req: AuthRequest, res: Response) {
  const email = await prisma.email.findFirst({ where: { id: req.params.id, userId: req.userId! }, include: { sender: true } });
  if (!email) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Email not found' } });
  return res.json({ success: true, data: toDto(email) });
}

export async function search(req: AuthRequest, res: Response) {
  const q = String(req.query.q || '');
  // Elasticsearch is the actual search engine; fall back to DB only if ES is down.
  try {
    const ids = await searchEmailDocs(req.userId!, q, 50);
    if (ids.length === 0 && q.trim()) return res.json({ success: true, data: { items: [], total: 0 } });
    const where: any = { userId: req.userId! };
    if (q.trim()) where.id = { in: ids };
    const items = await prisma.email.findMany({ where, include: { sender: true }, orderBy: { createdAt: 'desc' }, take: 50 });
    // Preserve ES ranking
    const order = new Map(ids.map((id, i) => [id, i]));
    if (q.trim()) items.sort((a: any, b: any) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    return res.json({ success: true, data: { items: items.map(toDto), total: items.length } });
  } catch {
    const items = await prisma.email.findMany({
      where: {
        userId: req.userId!,
        OR: [{ recipient: { contains: q, mode: 'insensitive' } }, { subject: { contains: q, mode: 'insensitive' } }],
      },
      include: { sender: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return res.json({ success: true, data: { items: items.map(toDto), total: items.length, fallback: true } });
  }
}
