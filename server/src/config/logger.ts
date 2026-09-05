import pino from 'pino';

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport:
    process.env.NODE_ENV === 'development'
      ? { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:standard' } }
      : undefined,
  redact: {
    paths: [
      'accessToken',
      'smtpPassword',
      'smtpUser',
      'GOOGLE_CLIENT_SECRET',
      'SLACK_CLIENT_SECRET',
      'SESSION_SECRET',
    ],
    censor: '[REDACTED]',
  },
});
