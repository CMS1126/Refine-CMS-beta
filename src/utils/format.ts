/**
 * Format a number as Thai Baht (THB), e.g. ฿12,500
 */
export function formatThb(amount: number): string {
  return `฿${Math.round(amount).toLocaleString('en-US')}`;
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
 * Get today's date in YYYY-MM-DD (Asia/Bangkok)
 */
export function getTodayBangkokIso(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

/**
 * Format a Thai phone number cleanly if 9 or 10 digits are provided
 */
export function formatThaiPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('0')) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 9 && digits.startsWith('02')) {
    return `${digits.slice(0, 2)}-${digits.slice(2, 5)}-${digits.slice(5)}`;
  }
  return phone;
}
