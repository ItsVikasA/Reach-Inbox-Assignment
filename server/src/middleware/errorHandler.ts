import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { logger } from '../config/logger';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: err.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ') },
    });
  }
  const status = err?.status || err?.statusCode || 500;
  const code = err?.code || (status === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR');
  const message = status === 500 ? 'Something went wrong' : err?.message || 'Request failed';
  if (status === 500) logger.error({ err }, 'Unhandled error');
  return res.status(status).json({ success: false, error: { code, message } });
}

export function notFound(_req: Request, res: Response) {
  return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Not found' } });
}
