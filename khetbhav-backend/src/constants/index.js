// Shared domain enumerations.
//
// These mirror the identifiers used by the React client (frontend-web
// src/constants/app.js) so that stored records stay compatible across the
// web app, the mobile app and the API. Keep both lists in sync.

const SEASONS = ['kharif', 'rabi', 'zaid'];

const CULTIVATION_STATUSES = ['planned', 'sown', 'growing', 'harvested'];

const EXPENSE_CATEGORIES = [
  'seeds',
  'fertilizers',
  'pesticides',
  'labour',
  'irrigation',
  'machinery',
  'transportation',
  'other',
];

const SALE_CATEGORY_ID = 'crop-sale';

const UNITS = {
  qtl: 100,
  kg: 1,
  ton: 1000,
};

const ALERT_CONDITIONS = ['above', 'below'];

const COMMODITIES = [
  'Onion',
  'Tomato',
  'Wheat',
  'Soybean',
  'Cotton',
  'Grapes',
  'Sugarcane',
  'Maize',
];

const LANGUAGES = ['en', 'mr', 'hi'];
const THEMES = ['light', 'dark', 'system'];
const CURRENCIES = ['INR'];

const NOTIFICATION_TYPES = {
  PRICE_ALERT_TRIGGERED: 'price_alert_triggered',
};

const TRANSACTION_TYPES = {
  EXPENSE: 'expense',
  INCOME: 'income',
};

const DEFAULT_PREFERENCES = {
  language: 'en',
  theme: 'light',
  currency: 'INR',
  unit: 'qtl',
  notifyInApp: true,
  notifyPush: true,
  notifyPriceAlerts: true,
  notifyWeeklySummary: false,
};

module.exports = {
  SEASONS,
  CULTIVATION_STATUSES,
  EXPENSE_CATEGORIES,
  SALE_CATEGORY_ID,
  UNITS,
  ALERT_CONDITIONS,
  COMMODITIES,
  LANGUAGES,
  THEMES,
  CURRENCIES,
  NOTIFICATION_TYPES,
  TRANSACTION_TYPES,
  DEFAULT_PREFERENCES,
};
