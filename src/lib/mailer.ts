import nodemailer from 'nodemailer';
import crypto from 'crypto';

export function createTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 465),
    secure: true,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

/** Generate a HMAC token: `{timestamp}_{hmac}` */
export function generateToken(email: string): string {
  const timestamp = Date.now().toString();
  const secret = process.env.NEXTAUTH_SECRET || '';
  const hmac = crypto
    .createHmac('sha256', secret)
    .update(email.toLowerCase() + timestamp)
    .digest('hex');
  return `${timestamp}_${hmac}`;
}

/** Verify a HMAC token. maxAgeMs defaults to 24 hours. */
export function verifyToken(email: string, token: string, maxAgeMs = 24 * 60 * 60 * 1000): boolean {
  try {
    const [timestamp, hmac] = token.split('_');
    if (!timestamp || !hmac) return false;
    if (Date.now() - Number(timestamp) > maxAgeMs) return false;
    const secret = process.env.NEXTAUTH_SECRET || '';
    const expected = crypto
      .createHmac('sha256', secret)
      .update(email.toLowerCase() + timestamp)
      .digest('hex');
    return crypto.timingSafeEqual(Buffer.from(hmac, 'hex'), Buffer.from(expected, 'hex'));
  } catch {
    return false;
  }
}
