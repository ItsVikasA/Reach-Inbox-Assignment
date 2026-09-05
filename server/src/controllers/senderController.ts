import { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { env, ETHEREAL_SMTP_HOST, ETHEREAL_SMTP_PORT } from '../config/env';
import { encrypt } from '../utils/crypto';
import { AuthRequest } from '../middleware/requireAuth';

const senderSchema = z.object({
  email: z.string().email(),
  displayName: z.string().max(200).optional(),
  smtpHost: z.string().default('smtp.ethereal.email'),
  smtpPort: z.coerce.number().default(587),
  smtpUser: z.string().default(''),
  smtpPassword: z.string().default(''),
});

export async function listSenders(req: AuthRequest, res: Response) {
  const senders = await prisma.sender.findMany({ where: { userId: req.userId! }, orderBy: { createdAt: 'asc' } });
  // Never expose SMTP credentials.
  return res.json({
    success: true,
    data: senders.map((s: any) => ({ id: s.id, email: s.email, displayName: s.displayName, isActive: s.isActive, createdAt: s.createdAt })),
  });
}

export async function createSender(req: AuthRequest, res: Response) {
  const parsed = senderSchema.parse(req.body);
  const sender = await prisma.sender.create({
    data: {
      userId: req.userId!,
      email: parsed.email.toLowerCase(),
      displayName: parsed.displayName,
      smtpHost: parsed.smtpHost || ETHEREAL_SMTP_HOST,
      smtpPort: parsed.smtpPort || ETHEREAL_SMTP_PORT,
      smtpUser: encrypt(parsed.smtpUser || env.ETHEREAL_SMTP_USER),
      smtpPassword: encrypt(parsed.smtpPassword || env.ETHEREAL_SMTP_PASSWORD),
      isActive: true,
    },
  });
  return res.status(201).json({ success: true, data: { id: sender.id, email: sender.email, displayName: sender.displayName } });
}
