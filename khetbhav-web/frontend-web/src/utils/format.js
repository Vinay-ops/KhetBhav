// Display formatting helpers. All of them are defensive: passing null,
// undefined, '' or 'abc' never returns NaN.

import { toSafeNumber } from './number';

export const DEFAULT_LOCALE = 'en-IN';

export function formatCurrency(
  value,
  { locale = DEFAULT_LOCALE, currency = 'INR', maximumFractionDigits = 0 } = {}
) {
  const n = toSafeNumber(value);
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits,
    }).format(n);
  } catch {
    return `${currency} ${n.toLocaleString(locale)}`;
  }
}

export function formatNumber(value, { locale = DEFAULT_LOCALE, maximumFractionDigits = 2 } = {}) {
  const n = toSafeNumber(value);
  return n.toLocaleString(locale, { maximumFractionDigits });
}

export function formatPercent(value, digits = 1) {
  return `${toSafeNumber(value).toFixed(digits)}%`;
}

export function formatArea(value) {
  return `${toSafeNumber(value).toLocaleString(DEFAULT_LOCALE, { maximumFractionDigits: 2 })}`;
}

/** Parse a date-like input (ISO string, Date) into a Date or null. */
export function parseDate(input) {
  if (!input) return null;
  if (input instanceof Date) return Number.isNaN(input.getTime()) ? null : input;
  const d = new Date(input);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDate(input, locale = DEFAULT_LOCALE) {
  const d = parseDate(input);
  if (!d) return '—';
  return d.toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(input, locale = DEFAULT_LOCALE) {
  const d = parseDate(input);
  if (!d) return '—';
  return d.toLocaleString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Value for <input type="date"> in the YYYY-MM-DD shape. */
export function toDateInputValue(input) {
  const d = parseDate(input);
  if (!d) return '';
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

/** Short month label (e.g. "Jul") from a "YYYY-MM" bucket key. */
export function formatMonthLabel(key, locale = DEFAULT_LOCALE) {
  const [year, month] = String(key).split('-').map(Number);
  if (!year || !month) return String(key);
  return new Date(year, month - 1, 1).toLocaleDateString(locale, { month: 'short' });
}

/** "YYYY-MM" bucket key for a date-like input. */
export function toMonthKey(input) {
  const d = parseDate(input);
  if (!d) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function todayIso() {
  return toDateInputValue(new Date());
}
