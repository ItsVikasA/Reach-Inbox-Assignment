import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { ExpressAdapter } from '@bull-board/express';
import { env } from './config/env';
import { emailQueue } from './queues/emailQueue';
import authRoutes from './routes/auth';
import emailRoutes from './routes/emails';
import slackRoutes from './routes/slack';
import senderRoutes from './routes/senders';
import healthRoutes from './routes/health';
import { errorHandler, notFound } from './middleware/errorHandler';

export function createApp() {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: env.FRONTEND_URL, credentials: true }));
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));

  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/emails', emailRoutes);
  app.use('/api/slack', slackRoutes);
  app.use('/api/senders', senderRoutes);

  // Bull Board (real queue visibility) protected with basic auth for local dev.
  const serverAdapter = new ExpressAdapter();
  serverAdapter.setBasePath('/admin/queues');
  createBullBoard({ queues: [new BullMQAdapter(emailQueue)], serverAdapter });
  const basicAuth = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const header = req.headers.authorization || '';
    const [scheme, encoded] = header.split(' ');
    if (scheme === 'Basic' && encoded) {
      const [u, p] = Buffer.from(encoded, 'base64').toString().split(':');
      if (u === env.BULL_BOARD_USERNAME && p === env.BULL_BOARD_PASSWORD) return next();
    }
    res.setHeader('WWW-Authenticate', 'Basic realm="bull-board"');
    return res.status(401).send('Authentication required');
  };
  app.use('/admin/queues', basicAuth, serverAdapter.getRouter());

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
