import { format, parseISO, isValid } from 'date-fns';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Format INR currency in en-IN locale, e.g. ₹45,000.00 */
export function formatCurrency(value) {
  if (value === null || value === undefined || value === '') return '-';
  const num = Number(value);
  return Number.isFinite(num) ? inrFormatter.format(num) : '-';
}

/** Format date as `08 Dec 2026` */
export function formatDate(value) {
  if (!value) return '-';
  const parsed = typeof value === 'string' ? parseISO(value) : value;
  return isValid(parsed) ? format(parsed, 'dd MMM yyyy') : '-';
}

/** Consistent 12-hour time formatter, e.g. `09:05 AM` */
export function formatTime(value) {
  if (!value) return '-';
  if (typeof value === 'string' && /^\d{2}:\d{2}(:\d{2})?$/.test(value.trim())) {
    const [h, m] = value.trim().split(':').map(Number);
    const ref = new Date(2000, 0, 1, h, m, 0);
    return format(ref, 'hh:mm a');
  }
  const parsed = typeof value === 'string' ? parseISO(value) : value;
  return isValid(parsed) ? format(parsed, 'hh:mm a') : '-';
}

/** Consistent date + time formatter, e.g. `08 Dec 2026, 09:05 AM` */
export function formatDateTime(value) {
  if (!value) return '-';
  const parsed = typeof value === 'string' ? parseISO(value) : value;
  return isValid(parsed) ? format(parsed, 'dd MMM yyyy, hh:mm a') : '-';
}

/** Format total minutes as `8h 30m` */
export function formatDuration(minutes) {
  const mins = Number(minutes);
  if (!Number.isFinite(mins) || mins < 0) return '0h 00m';
  const rounded = Math.round(mins);
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

/** Format elapsed seconds as `HH:MM:SS` */
export function formatTimer(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

/** Local YYYY-MM-DD key */
export function toISODate(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Human-readable source label */
export function formatSourceLabel(source) {
  const s = String(source || '').toUpperCase();
  if (s === 'WEB' || s.includes('WEB')) return 'Web Portal';
  if (s === 'MOBILE' || s.includes('MOBILE')) return 'Mobile GPS';
  if (s === 'HARDWARE' || s.includes('BIOMETRIC')) return 'Biometric Terminal';
  return source || 'Web Portal';
}
