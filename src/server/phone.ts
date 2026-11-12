/**
 * Normalise a phone number to E.164 (+256772123456).
 *
 * Accepts the formats Ugandan users actually type: 0772 123456, 772123456,
 * 256772123456, +256 772 123 456, 00256772123456. Numbers without a country
 * code are assumed to be in `defaultCountryCode`.
 */
export function normalizePhone(input: unknown, defaultCountryCode = '256'): string | null {
  if (typeof input !== 'string') return null;
  let digits = input.trim().replace(/[\s\-().]/g, '');
  if (!/^\+?\d+$/.test(digits)) return null;

  if (digits.startsWith('+')) digits = digits.slice(1);
  else if (digits.startsWith('00')) digits = digits.slice(2);
  else if (digits.startsWith('0')) digits = defaultCountryCode + digits.slice(1);
  else if (defaultCountryCode === '256' && digits.length === 9) digits = defaultCountryCode + digits;

  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  // Ugandan numbers are +256 followed by exactly 9 digits.
  if (digits.startsWith('256') && digits.length !== 12) return null;
  return `+${digits}`;
}

/** Country calling codes we will send SMS to (guards against SMS-pumping fraud). */
export function allowedCountryCodes(): string[] {
  return (process.env.OTP_ALLOWED_COUNTRY_CODES || '256')
    .split(',')
    .map(c => c.trim().replace(/^\+/, ''))
    .filter(Boolean);
}

export function isAllowedCountry(e164: string): boolean {
  return allowedCountryCodes().some(code => e164.startsWith(`+${code}`));
}

/** +256772123456 -> +256 772 ••• 456 (for logs and UI). */
export function maskPhone(e164: string): string {
  return e164.length > 7 ? `${e164.slice(0, 7)} ••• ${e164.slice(-3)}` : e164;
}
