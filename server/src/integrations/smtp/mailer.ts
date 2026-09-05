import nodemailer from 'nodemailer';
import { env, ETHEREAL_SMTP_HOST, ETHEREAL_SMTP_PORT } from '../../config/env';
import { decrypt } from '../../utils/crypto';

export interface SenderConfig {
  email: string;
  displayName?: string | null;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPassword: string;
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
): Promise<{ messageId?: string; previewUrl?: string }> {
  const cfg = resolveSmtpConfig(sender);
  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: false,
    auth: cfg.user ? { user: cfg.user, pass: cfg.pass } : undefined,
  });

  const from = sender.displayName ? `"${sender.displayName}" <${sender.email}>` : sender.email;
  const isHtml = /<\s*(p|br|div|b|i|u|a|h[1-6])[\s>]/i.test(body);
  const info = await transporter.sendMail({
    from,
    to,
    subject,
    text: isHtml ? body.replace(/<[^>]*>/g, '') : body,
    html: isHtml ? body : undefined,
  });
  const previewUrl = nodemailer.getTestMessageUrl(info) || undefined;
  return { messageId: info.messageId, previewUrl };
}
