import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

// Ethereal's SMTP endpoint is fixed — not a secret, so it's a code constant,
// not an env var. Only the per-account USER/PASSWORD come from env.
export const ETHEREAL_SMTP_HOST = 'smtp.ethereal.email';
export const ETHEREAL_SMTP_PORT = 587;

const envSchema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().default(5000),
  FRONTEND_URL: z.string().default('http://localhost:5173'),

  // Neon Postgres connection string (YOU fill this).
  // Example: postgresql://user:password@ep-xxx.neon.tech/reachinbox?sslmode=require
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required (use your Neon connection string)'),

  // Upstash Redis TCP connection string (YOU fill this — use the TCP/redis:// endpoint,
  // not the HTTPS REST URL). Example: rediss://default:password@host:6379
  REDIS_URL: z.string().min(1, 'REDIS_URL is required (use your Upstash Redis TCP link)'),

  ELASTICSEARCH_URL: z.string().default('http://localhost:9200'),
  ELASTICSEARCH_INDEX: z.string().default('emails'),

  // Single secret: used for JWT signing AND token/password encryption. YOU fill this.
  SESSION_SECRET: z.string().min(8, 'SESSION_SECRET is required'),

  GOOGLE_CLIENT_ID: z.string().default(''),
  GOOGLE_CLIENT_SECRET: z.string().default(''),
  GOOGLE_CALLBACK_URL: z.string().default('http://localhost:5000/api/auth/google/callback'),

  SLACK_CLIENT_ID: z.string().default(''),
  SLACK_CLIENT_SECRET: z.string().default(''),
  SLACK_REDIRECT_URI: z.string().default('http://localhost:5000/api/slack/callback'),

  WORKER_CONCURRENCY: z.coerce.number().default(5),
  DEFAULT_EMAIL_DELAY_SECONDS: z.coerce.number().default(2),
  DEFAULT_MAX_EMAILS_PER_HOUR: z.coerce.number().default(200),

  BULL_BOARD_USERNAME: z.string().default('admin'),
  BULL_BOARD_PASSWORD: z.string().default('admin123'),

  // Ethereal test-mailbox credentials (YOU fill these — create at https://ethereal.email/create).
  ETHEREAL_SMTP_USER: z.string().default(''),
  ETHEREAL_SMTP_PASSWORD: z.string().default(''),

  // Production email delivery over HTTPS (Render blocks outbound SMTP ports, so SMTP
  // always times out there regardless of provider). Set this on Render; leave empty locally
  // to keep using Ethereal SMTP. Free at brevo.com (300 emails/day).
  BREVO_API_KEY: z.string().default(''),
  // From address used with the HTTPS provider. Must be a sender verified in Brevo
  // (Brevo dashboard > Senders & IP). Falls back to the Sender row's email when empty.
  MAIL_FROM: z.string().default(''),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment variables. Check .env against .env.example');
}

export const env = {
  ...parsed.data,
  // Derived, not configured: one secret rules sessions; secure cookies only in production.
  jwtSecret: parsed.data.SESSION_SECRET,
  cookieSecure: parsed.data.NODE_ENV === 'production',
  // The client and API are separate Render services, so production requests need a cross-origin cookie.
  cookieSameSite: parsed.data.NODE_ENV === 'production' ? ('none' as const) : ('lax' as const),
};
