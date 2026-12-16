/**
 * QR payment: the Czech short payment descriptor (SPD, "QR platba"). The code
 * only says where and how much; any banking app pays it. The platform never
 * touches the money.
 */

/** A sample IBAN with a valid check digit, used in docs of Czech banks. Not a real person's account. */
export const DEMO_IBAN = 'CZ6508000000192000145399';

/** The SPD message may only hold a limited set of characters and no diacritics. */
export function spdText(text: string, maxLength = 60): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 .,:/+-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()
    .slice(0, maxLength);
}

export function isIban(value: string): boolean {
  const iban = value.replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{10,30}$/.test(iban)) return false;
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  let remainder = 0;
  for (const char of rearranged) {
    const digits = /[A-Z]/.test(char) ? String(char.charCodeAt(0) - 55) : char;
    for (const digit of digits) remainder = (remainder * 10 + Number(digit)) % 97;
  }
  return remainder === 1;
}

export function normalizeIban(value: string): string {
  return value.replace(/\s+/g, '').toUpperCase();
}

/** `SPD*1.0*ACC:<IBAN>*AM:<amount>*CC:CZK*MSG:<text>`; amount in haléře. */
export function makePaymentCode(options: {
  iban: string;
  amountMinor?: number;
  message: string;
}): string {
  const parts = ['SPD', '1.0', `ACC:${normalizeIban(options.iban)}`];
  if (options.amountMinor !== undefined) {
    parts.push(`AM:${(options.amountMinor / 100).toFixed(2)}`);
  }
  parts.push('CC:CZK', `MSG:${spdText(options.message)}`);
  return parts.join('*');
}

const STORAGE_KEY = 'beroun.market.payment-account';

/** The owner's account for QR payments, kept in this browser only. */
export function loadAccount(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? DEMO_IBAN;
  } catch {
    return DEMO_IBAN;
  }
}

export function saveAccount(iban: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, normalizeIban(iban));
  } catch {
    // Private mode: the account is simply not remembered.
  }
}
