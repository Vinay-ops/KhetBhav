// Defensive numeric helpers for monetary and quantity arithmetic.
//
// These mirror frontend-web src/utils/number.js so that figures computed on
// either side of the API agree. Money is rounded to 2 decimals using the same
// EPSILON-guarded rounding as the client.

function toSafeNumber(value, fallback = 0) {
  if (value === null || value === undefined || value === '') return fallback;
  const parsed = typeof value === 'number' ? value : Number(String(value).replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : fallback;
}

function roundCurrency(value, precision = 2) {
  const factor = 10 ** precision;
  const n = toSafeNumber(value);
  return Math.round((n + Number.EPSILON) * factor) / factor;
}

function multiplyCurrency(a, b) {
  return roundCurrency(toSafeNumber(a) * toSafeNumber(b));
}

function sumBy(items, selector) {
  return (items || []).reduce((total, item) => total + toSafeNumber(selector(item)), 0);
}

/** Convert a quantity in `unit` to kilograms. Unknown units fall back to kg. */
function toKg(quantity, unit, unitTable) {
  const factor = unitTable?.[unit] ?? 1;
  return toSafeNumber(quantity) * factor;
}

/** Convert a quantity between two units using the kg-base factor table. */
function convertQuantity(quantity, fromUnit, toUnit, unitTable) {
  const from = unitTable?.[fromUnit] ?? 1;
  const to = unitTable?.[toUnit] ?? 1;
  return (toSafeNumber(quantity) * from) / to;
}

module.exports = {
  toSafeNumber,
  roundCurrency,
  multiplyCurrency,
  sumBy,
  toKg,
  convertQuantity,
};
