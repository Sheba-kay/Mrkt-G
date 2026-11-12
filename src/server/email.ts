import nodemailer from 'nodemailer';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailProvider {
  readonly name: string;
  send(message: EmailMessage): Promise<void>;
}

/** Development provider: prints the message to the server console. */
class ConsoleEmailProvider implements EmailProvider {
  readonly name = 'console';
  async send({ to, subject, text }: EmailMessage) {
    console.log(`\n[EMAIL -> ${to}] ${subject}\n${text}\n`);
  }
}

/**
 * SMTP provider — works with Gmail (app password), Zoho, Brevo, Mailgun,
 * Amazon SES, Resend's SMTP relay, etc.
 *
 * Env: SMTP_HOST, SMTP_PORT (default 587), SMTP_USER, SMTP_PASS,
 * SMTP_SECURE ("true" for port 465), EMAIL_FROM.
 */
class SmtpEmailProvider implements EmailProvider {
  readonly name = 'smtp';
  private transport: ReturnType<typeof nodemailer.createTransport>;

  constructor(private from: string) {
    const port = Number(process.env.SMTP_PORT || 587);
    this.transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000
    });
  }

  async send(message: EmailMessage) {
    await this.transport.sendMail({ from: this.from, ...message });
  }
}

let cached: EmailProvider | null = null;

/** Throws if email is not configured for this environment. */
export function getEmailProvider(): EmailProvider {
  if (cached) return cached;
  const isProduction = process.env.NODE_ENV === 'production';
  const kind = (process.env.EMAIL_PROVIDER || (isProduction ? '' : 'console')).toLowerCase();

  if (kind === 'console') {
    if (isProduction) throw new Error('EMAIL_PROVIDER=console is not allowed in production.');
    cached = new ConsoleEmailProvider();
  } else if (kind === 'smtp') {
    const from = process.env.EMAIL_FROM || process.env.SMTP_USER;
    if (!process.env.SMTP_HOST || !from) {
      throw new Error('EMAIL_PROVIDER=smtp needs SMTP_HOST and EMAIL_FROM (or SMTP_USER).');
    }
    cached = new SmtpEmailProvider(from);
  } else {
    throw new Error(kind ? `Unknown EMAIL_PROVIDER "${kind}".` : 'EMAIL_PROVIDER must be set in production.');
  }
  return cached;
}

export function isDevEmailProvider(): boolean {
  try {
    return getEmailProvider().name === 'console';
  } catch {
    return false;
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Lower-cased, trimmed email, or null if it doesn't look like an address. */
export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const email = raw.trim().toLowerCase();
  return email.length <= 254 && EMAIL_PATTERN.test(email) ? email : null;
}

/** j***@gmail.com — for logs. */
export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  return `${local.slice(0, 1)}***@${domain}`;
}

export function otpEmail(code: string, minutes: number): Omit<EmailMessage, 'to'> {
  return {
    subject: `${code} is your Cattle Marketplace sign-in code`,
    text:
      `Your Cattle Marketplace sign-in code is ${code}.\n\n` +
      `It expires in ${minutes} minutes. If you didn't try to sign in, you can ignore this email.\n` +
      `Never share this code with anyone.`,
    html:
      `<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:420px;margin:auto;padding:24px;color:#1c1917">` +
      `<p style="margin:0 0 12px">Your Cattle Marketplace sign-in code is:</p>` +
      `<p style="font-size:32px;font-weight:700;letter-spacing:8px;margin:0 0 16px;font-family:monospace">${code}</p>` +
      `<p style="margin:0 0 8px;color:#57534e;font-size:14px">It expires in ${minutes} minutes. If you didn't try to sign in, you can ignore this email.</p>` +
      `<p style="margin:0;color:#57534e;font-size:14px">Never share this code with anyone.</p></div>`
  };
}
