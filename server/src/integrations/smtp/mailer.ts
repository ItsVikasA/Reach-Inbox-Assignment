import nodemailer from 'nodemailer';
import { env, ETHEREAL_SMTP_HOST, ETHEREAL_SMTP_PORT } from '../../config/env';
import { logger } from '../../config/logger';
import { decrypt } from '../../utils/crypto';

// Fail fast instead of Nodemailer's 2-minute default connection timeout,
// so a blocked network never parks a worker slot in Active for minutes.
const SMTP_TIMEOUTS = {
  connectionTimeout: 20_000,
  greetingTimeout: 15_000,
  socketTimeout: 30_000,
};

export interface SenderConfig {
  email: string;
  displayName?: string | null;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPassword: string;
}

export interface SendResult {
  messageId?: string;
  previewUrl?: string;
}

/** True on hosts like Render where BREVO_API_KEY is set (SMTP ports are blocked there). */
export function useHttpsEmailProvider(): boolean {
  return env.BREVO_API_KEY.length > 0;
}

export function emailProviderName(): string {
  return useHttpsEmailProvider() ? 'brevo-https' : 'ethereal-smtp';
}

export function resolveSmtpConfig(sender: SenderConfig): { host: string; port: number; user: string; pass: string } {
  return {
    host: sender.smtpHost || ETHEREAL_SMTP_HOST,
    port: sender.smtpPort || ETHEREAL_SMTP_PORT,
    // smtpUser/Password may be stored encrypted; decrypt handles plaintext fallback.
    user: decrypt(sender.smtpUser) || env.ETHEREAL_SMTP_USER,
    pass: decrypt(sender.smtpPassword) || env.ETHEREAL_SMTP_PASSWORD,
  };
}

export async function sendEmailViaSmtp(
  sender: SenderConfig,
  to: string,
  subject: string,
  body: string,
): Promise<SendResult> {
  const cfg = resolveSmtpConfig(sender);
  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: false,
    auth: cfg.user ? { user: cfg.user, pass: cfg.pass } : undefined,
    ...SMTP_TIMEOUTS,
  });

  const from = sender.displayName ? `"${sender.displayName}" <${sender.email}>` : sender.email;
  const isHtml = /<\s*(p|br|div|b|i|u|a|h[1-6])[\s>]/i.test(body);
  try {
    const info = await transporter.sendMail({
      from,
      to,
      subject,
      text: isHtml ? body.replace(/<[^>]*>/g, '') : body,
      html: isHtml ? body : undefined,
    });
    const previewUrl = nodemailer.getTestMessageUrl(info) || undefined;
    return { messageId: info.messageId, previewUrl };
  } catch (err: any) {
    // Log host/port (never credentials) so SMTP blocks are diagnosable in one line.
    logger.error({ err: err?.message, host: cfg.host, port: cfg.port, to }, 'SMTP send failed');
    throw err;
  }
}

/**
 * Production delivery over HTTPS (port 443, never blocked by cloud hosts).
 * Brevo free tier: 300 emails/day to any recipient once a sender is verified.
 * MAIL_FROM must be that verified sender; per-email To/CC/subject/body stay dynamic.
 */
export async function sendEmailViaBrevoHttps(
  sender: SenderConfig,
  to: string,
  subject: string,
  body: string,
): Promise<SendResult> {
  const fromEmail = env.MAIL_FROM || sender.email;
  const fromName = sender.displayName || undefined;
  const isHtml = /<\s*(p|br|div|b|i|u|a|h[1-6])[\s>]/i.test(body);

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json', 'api-key': env.BREVO_API_KEY },
    body: JSON.stringify({
      sender: fromName ? { email: fromEmail, name: fromName } : { email: fromEmail },
      to: [{ email: to }],
      subject,
      htmlContent: isHtml ? body : undefined,
      textContent: isHtml ? body.replace(/<[^>]*>/g, '') : body,
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    const err: any = new Error(`Brevo API ${res.status}: ${detail.slice(0, 300)}`);
    err.status = res.status;
    // 4xx (bad key, unverified sender, rejected recipient) is permanent: fail fast, no retries.
    if (res.status >= 400 && res.status < 500) err.permanent = true;
    logger.error({ status: res.status, to }, 'Brevo HTTPS send failed');
    throw err;
  }

  const data = (await res.json()) as { messageId?: string };
  // No preview URL on a real provider; messageId proves delivery (visible in Brevo dashboard).
  return { messageId: data.messageId };
}

/**
 * Dispatcher used by the worker: HTTPS provider on Render (BREVO_API_KEY set),
 * Ethereal SMTP locally (key empty). Job result shape is identical either way.
 */
export async function sendEmail(
  sender: SenderConfig,
  to: string,
  subject: string,
  body: string,
): Promise<SendResult> {
  if (useHttpsEmailProvider()) return sendEmailViaBrevoHttps(sender, to, subject, body);
  return sendEmailViaSmtp(sender, to, subject, body);
}
