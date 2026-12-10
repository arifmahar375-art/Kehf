export const DEFAULT_TIMEZONE = 'Asia/Karachi';

export function formatPKR(amount: number, currency = 'PKR'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${currency} ${safe.toLocaleString('en-PK', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateDDMMYYYY(input: string | Date | unknown, timezone = DEFAULT_TIMEZONE): string {
  if (!input) return '—';
  let date: Date;
  if (input instanceof Date) {
    date = input;
  } else if (typeof input === 'string') {
    date = new Date(input);
  } else if (typeof input === 'object' && input !== null && 'toDate' in input && typeof (input as { toDate: () => Date }).toDate === 'function') {
    date = (input as { toDate: () => Date }).toDate();
  } else {
    return '—';
  }
  if (Number.isNaN(date.getTime())) return '—';

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(date);

  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  return `${d}-${m}-${y}`;
}

export function formatDateTimeKarachi(input: string | Date | unknown, timezone = DEFAULT_TIMEZONE): string {
  if (!input) return '—';
  let date: Date;
  if (input instanceof Date) {
    date = input;
  } else if (typeof input === 'string') {
    date = new Date(input);
  } else if (typeof input === 'object' && input !== null && 'toDate' in input && typeof (input as { toDate: () => Date }).toDate === 'function') {
    date = (input as { toDate: () => Date }).toDate();
  } else {
    return '—';
  }
  if (Number.isNaN(date.getTime())) return '—';

  const datePart = formatDateDDMMYYYY(date, timezone);
  const timePart = new Intl.DateTimeFormat('en-PK', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
  return `${datePart} ${timePart}`;
}

export function toKarachiDateKey(input: string | Date = new Date()): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  return formatDateDDMMYYYY(date, DEFAULT_TIMEZONE);
}

export function isSameKarachiDay(isoA: string, dateB: Date = new Date()): boolean {
  return toKarachiDateKey(isoA) === toKarachiDateKey(dateB);
}

export function isSameKarachiMonth(isoA: string, dateB: Date = new Date()): boolean {
  const a = formatDateDDMMYYYY(isoA);
  const b = formatDateDDMMYYYY(dateB);
  return a.slice(3) === b.slice(3);
}

export function isSameKarachiYear(isoA: string, dateB: Date = new Date()): boolean {
  const a = formatDateDDMMYYYY(isoA);
  const b = formatDateDDMMYYYY(dateB);
  return a.slice(6) === b.slice(6);
}

export function sanitizeId(prefix: string): string {
  const rand = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
    : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

export function generateInvoiceNumber(prefix = 'KT'): string {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${y}${m}${d}-${rand}`;
}
