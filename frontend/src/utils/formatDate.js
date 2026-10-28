import { format, parseISO, isValid } from 'date-fns';

/**
 * Format a date string or Date object.
 * @param {string|Date} date
 * @param {string} fmt - date-fns format string, default 'MMM d, yyyy'
 * @returns {string}
 */
export function formatDate(date, fmt = 'MMM d, yyyy') {
  if (!date) return '—';
  const parsed = typeof date === 'string' ? parseISO(date) : date;
  return isValid(parsed) ? format(parsed, fmt) : '—';
}

/** Format with time: "Oct 15, 2024 at 3:30 PM" */
export function formatDateTime(date) {
  return formatDate(date, "MMM d, yyyy 'at' h:mm a");
}

/** Format just the time: "3:30 PM" */
export function formatTime(date) {
  return formatDate(date, 'h:mm a');
}
