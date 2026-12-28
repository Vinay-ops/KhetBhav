// Shared Zod building blocks reused across the module validators.
//
// Query-string values all arrive as strings, so numeric/enum/boolean fields
// use coercion. Booleans are handled explicitly because `z.coerce.boolean()`
// treats the string "false" as true.

const { z } = require('zod');
const {
  SEASONS, CULTIVATION_STATUSES, EXPENSE_CATEGORIES, UNITS, ALERT_CONDITIONS,
  LANGUAGES, THEMES, CURRENCIES, COMMODITIES, TRANSACTION_TYPES,
} = require('../constants');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const idParam = z.string().uuid({ message: 'A valid identifier is required.' });
const isoDate = z.string().regex(DATE_RE, { message: 'Date must be formatted as YYYY-MM-DD.' });

const optionalDate = z.union([isoDate, z.literal(''), z.null()]).optional();
const optionalString = (max = 240) => z.string().trim().max(max).optional();
const optionalMoney = z.coerce.number().min(0).optional();
const requiredMoney = z.coerce.number().min(0);

const seasonEnum = z.enum(SEASONS);
const statusEnum = z.enum(CULTIVATION_STATUSES);
const categoryEnum = z.enum(EXPENSE_CATEGORIES);
const unitEnum = z.enum(Object.keys(UNITS));
const conditionEnum = z.enum(ALERT_CONDITIONS);
const commodityEnum = z.enum(COMMODITIES);
const languageEnum = z.enum(LANGUAGES);
const themeEnum = z.enum(THEMES);
const currencyEnum = z.enum(CURRENCIES);
const transactionTypeEnum = z.enum([TRANSACTION_TYPES.EXPENSE, TRANSACTION_TYPES.INCOME]);

const booleanish = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((value) => value === true || value === 'true' || value === '1');

const sortDirection = z.enum(['asc', 'desc']).optional();

const pagination = {
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(200).optional(),
};

/** Optional uuid query param (empty string coerces to undefined). */
const optionalId = z
  .union([idParam, z.literal('')])
  .optional()
  .transform((value) => (value === '' ? undefined : value));

const optionalEnum = (schema) => z.union([schema, z.literal('')]).optional().transform((v) => (v === '' ? undefined : v));

module.exports = {
  z,
  DATE_RE,
  idParam,
  isoDate,
  optionalDate,
  optionalString,
  optionalMoney,
  requiredMoney,
  seasonEnum,
  statusEnum,
  categoryEnum,
  unitEnum,
  conditionEnum,
  commodityEnum,
  languageEnum,
  themeEnum,
  currencyEnum,
  transactionTypeEnum,
  booleanish,
  sortDirection,
  pagination,
  optionalId,
  optionalEnum,
};
