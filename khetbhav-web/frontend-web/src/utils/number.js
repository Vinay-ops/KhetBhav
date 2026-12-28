// Numeric helpers shared by formatting and financial calculations.

/** Coerce any value (string, null, undefined, NaN) into a finite number. */
export function toSafeNumber(value, fallback = 0) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : fallback;
  if (value === null || value === undefined || value === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * Round a currency amount to 2 decimals without the usual floating-point
 * drift (0.1 + 0.2 === 0.30000000000000004).
 */
export function roundCurrency(value) {
  const n = toSafeNumber(value);
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Multiply two values and round the money result safely. */
export function multiplyCurrency(a, b) {
  return roundCurrency(toSafeNumber(a) * toSafeNumber(b));
}

export function clamp(value, min, max) {
  return Math.min(Math.max(toSafeNumber(value), min), max);
}

export function sumBy(items = [], getValue = (item) => item) {
  return items.reduce((total, item) => {
    const value = toSafeNumber(typeof getValue === 'function' ? getValue(item) : item);
    return total + value;
  }, 0);
}

/** True when the value parses to a finite number greater than zero. */
export function isPositiveNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0;
}

/** True when the value parses to a finite number greater than or equal to zero. */
export function isNonNegativeNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0;
}

/** Sort helper for arrays of objects with a numeric or string key. */
export function compareBy(key, direction = 'asc') {
  const dir = direction === 'desc' ? -1 : 1;
  return (a, b) => {
    const av = a?.[key];
    const bv = b?.[key];
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
    return String(av ?? '').localeCompare(String(bv ?? '')) * dir;
  };
}
