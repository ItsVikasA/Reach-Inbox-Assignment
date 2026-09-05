import crypto from 'crypto';
import { env } from '../config/env';

// Simple AES-256-GCM encryption for stored tokens/passwords.
// Key derived from SESSION_SECRET so no extra secret is needed.
function getKey(): Buffer {
  return crypto.createHash('sha256').update(env.SESSION_SECRET).digest();
}

export function encrypt(plain: string): string {
  if (!plain) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

export function decrypt(payload: string): string {
  if (!payload) return '';
  // Backwards compat: values stored unencrypted (dev seed) contain no ':' separators of this form.
  const parts = payload.split(':');
  if (parts.length !== 3) return payload;
  const [ivHex, tagHex, encHex] = parts;
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const dec = Buffer.concat([decipher.update(Buffer.from(encHex, 'hex')), decipher.final()]);
    return dec.toString('utf8');
  } catch {
    return payload;
  }
}
