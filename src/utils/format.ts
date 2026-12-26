export type CurrencyCode = 'USD' | 'KHR';

export const DEFAULT_KHR_RATE = 4100;

/**
 * Format an amount in USD, e.g. $120.00
 */
export function formatUsd(amount: number): string {
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Format an amount in Cambodian Riel (KHR), e.g. 492,000 ៛
 */
export function formatKhr(amountKhr: number): string {
  return `${Math.round(amountKhr).toLocaleString('en-US')} ៛`;
}

/**
 * Format an amount in the requested currency (USD or KHR)
 */
export function formatCurrency(
  amountUsd: number,
  currency: CurrencyCode = 'USD',
  khrRate: number = DEFAULT_KHR_RATE
): string {
  if (currency === 'KHR') {
    return formatKhr(amountUsd * khrRate);
  }
  return formatUsd(amountUsd);
}

/**
 * Convert internal YYYY-MM-DD date string to dd/mm/yyyy
 */
export function formatDateDdMmYyyy(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [year, month, day] = parts;
  return `${day}/${month}/${year}`;
}

/**
 * Get today's date in YYYY-MM-DD (UTC+7 Indochina Time)
 */
export function getTodayIso(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Phnom_Penh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

/** Alias kept for backwards compatibility */
export const getTodayBangkokIso = getTodayIso;

/**
 * Format phone number cleanly if 9 or 10 digits
 */
export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('0')) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 9 && digits.startsWith('0')) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return phone;
}
