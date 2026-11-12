import { maskPhone } from './phone.ts';

export interface SmsProvider {
  readonly name: string;
  send(toE164: string, message: string): Promise<void>;
}

/** Development provider: prints the message to the server console. */
class ConsoleSmsProvider implements SmsProvider {
  readonly name = 'console';
  async send(to: string, message: string) {
    console.log(`\n[SMS -> ${to}] ${message}\n`);
  }
}

/**
 * Africa's Talking SMS (https://africastalking.com) — wide coverage across
 * Uganda (MTN, Airtel). Uses the plain HTTP API, so no SDK dependency.
 *
 * Env: AT_USERNAME, AT_API_KEY, optional AT_SENDER_ID (registered alphanumeric
 * sender / short code). AT_USERNAME=sandbox targets the sandbox API.
 */
class AfricasTalkingSmsProvider implements SmsProvider {
  readonly name = 'africastalking';
  constructor(
    private username: string,
    private apiKey: string,
    private senderId?: string
  ) {}

  async send(to: string, message: string) {
    const host = this.username === 'sandbox' ? 'api.sandbox.africastalking.com' : 'api.africastalking.com';
    const body = new URLSearchParams({ username: this.username, to, message });
    if (this.senderId) body.set('from', this.senderId);

    const res = await fetch(`https://${host}/version1/messaging`, {
      method: 'POST',
      headers: {
        apiKey: this.apiKey,
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body,
      signal: AbortSignal.timeout(10_000)
    });

    const text = await res.text();
    if (!res.ok) {
      throw new Error(`Africa's Talking HTTP ${res.status}: ${text.slice(0, 200)}`);
    }
    let recipient: any;
    try {
      recipient = JSON.parse(text)?.SMSMessageData?.Recipients?.[0];
    } catch {
      throw new Error(`Africa's Talking returned an unexpected response: ${text.slice(0, 200)}`);
    }
    // 100 Processed, 101 Sent, 102 Queued are successes; anything else failed.
    if (!recipient || ![100, 101, 102].includes(Number(recipient.statusCode))) {
      throw new Error(`Africa's Talking rejected SMS to ${maskPhone(to)}: ${recipient?.status || text.slice(0, 200)}`);
    }
  }
}

let provider: SmsProvider | null = null;

export function getSmsProvider(): SmsProvider {
  if (provider) return provider;
  const choice = (process.env.SMS_PROVIDER || (process.env.NODE_ENV === 'production' ? '' : 'console')).toLowerCase();

  if (choice === 'africastalking') {
    const { AT_USERNAME, AT_API_KEY, AT_SENDER_ID } = process.env;
    if (!AT_USERNAME || !AT_API_KEY) {
      throw new Error('SMS_PROVIDER=africastalking requires AT_USERNAME and AT_API_KEY.');
    }
    provider = new AfricasTalkingSmsProvider(AT_USERNAME, AT_API_KEY, AT_SENDER_ID || undefined);
  } else if (choice === 'console') {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('SMS_PROVIDER=console is not allowed in production.');
    }
    provider = new ConsoleSmsProvider();
  } else {
    throw new Error('No SMS provider configured. Set SMS_PROVIDER=africastalking (or console for development).');
  }
  return provider;
}

/** True when codes are only printed locally, so the API may echo them for testing. */
export function isDevSmsProvider(): boolean {
  try {
    return getSmsProvider().name === 'console';
  } catch {
    return false;
  }
}
