// Application-wide constants. Keep enumerations here so ids stay stable
// across services, contexts, forms and translations (labels are resolved
// through i18n using the `labelKey`).

export const LANGUAGES = [
  { id: 'en', label: 'English', nativeLabel: 'English' },
  { id: 'mr', label: 'Marathi', nativeLabel: 'मराठी' },
  { id: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
];

export const DEFAULT_LANGUAGE = 'en';

export const THEMES = [
  { id: 'light', labelKey: 'settings.themeLight' },
  { id: 'dark', labelKey: 'settings.themeDark' },
  { id: 'system', labelKey: 'settings.themeSystem' },
];

export const DEFAULT_THEME = 'light';

export const CURRENCIES = [{ id: 'INR', label: 'INR (₹)', symbol: '₹' }];
export const DEFAULT_CURRENCY = 'INR';

// Measurement units. `toKg` lets us normalise quantities so prices expressed
// in different units can be compared safely.
export const UNITS = [
  { id: 'qtl', labelKey: 'unit.qtl', short: 'qtl', toKg: 100 },
  { id: 'kg', labelKey: 'unit.kg', short: 'kg', toKg: 1 },
  { id: 'ton', labelKey: 'unit.ton', short: 'ton', toKg: 1000 },
];
export const DEFAULT_UNIT = 'qtl';

export const SEASONS = [
  { id: 'kharif', labelKey: 'season.kharif' },
  { id: 'rabi', labelKey: 'season.rabi' },
  { id: 'zaid', labelKey: 'season.zaid' },
];

export const CULTIVATION_STATUSES = [
  { id: 'planned', labelKey: 'cropStatus.planned', variant: 'neutral' },
  { id: 'sown', labelKey: 'cropStatus.sown', variant: 'warning' },
  { id: 'growing', labelKey: 'cropStatus.growing', variant: 'warning' },
  { id: 'harvested', labelKey: 'cropStatus.harvested', variant: 'success' },
];

export const EXPENSE_CATEGORIES = [
  { id: 'seeds', labelKey: 'expenseCategory.seeds', icon: 'grass' },
  { id: 'fertilizers', labelKey: 'expenseCategory.fertilizers', icon: 'compost' },
  { id: 'pesticides', labelKey: 'expenseCategory.pesticides', icon: 'bug_report' },
  { id: 'labour', labelKey: 'expenseCategory.labour', icon: 'groups' },
  { id: 'irrigation', labelKey: 'expenseCategory.irrigation', icon: 'water_drop' },
  { id: 'machinery', labelKey: 'expenseCategory.machinery', icon: 'agriculture' },
  { id: 'transportation', labelKey: 'expenseCategory.transportation', icon: 'local_shipping' },
  { id: 'other', labelKey: 'expenseCategory.other', icon: 'receipt_long' },
];

export const SALE_CATEGORY = { id: 'crop-sale', labelKey: 'expenseCategory.cropSale', icon: 'payments' };

export const ALERT_CONDITIONS = [
  { id: 'above', labelKey: 'alerts.conditionAbove' },
  { id: 'below', labelKey: 'alerts.conditionBelow' },
];

export const COMMODITIES = [
  'Onion',
  'Tomato',
  'Wheat',
  'Soybean',
  'Cotton',
  'Grapes',
  'Sugarcane',
  'Maize',
];

export const DISTRICTS = ['Nashik', 'Jalgaon', 'Pune', 'Ahmednagar', 'Chhatrapati Sambhajinagar'];

export const STATES = ['Maharashtra'];

export const NAV_ITEMS = [
  { id: 'dashboard', labelKey: 'nav.dashboard', icon: 'dashboard', path: '/' },
  { id: 'crops', labelKey: 'nav.crops', icon: 'eco', path: '/crops' },
  { id: 'diary', labelKey: 'nav.diary', icon: 'menu_book', path: '/diary' },
  { id: 'mandi', labelKey: 'nav.mandi', icon: 'storefront', path: '/mandi' },
  { id: 'analytics', labelKey: 'nav.analytics', icon: 'monitoring', path: '/analytics' },
  { id: 'alerts', labelKey: 'nav.alerts', icon: 'notifications_active', path: '/alerts' },
  { id: 'settings', labelKey: 'nav.settings', icon: 'settings', path: '/settings' },
];

// Seed farmer profile used by the development provider.
export const DEFAULT_PROFILE = {
  id: 'user-1',
  name: 'Vinay Deshmukh',
  shortName: 'Vinay',
  mobile: '+91 98230 45120',
  email: 'vinay.deshmukh@khetbhav.in',
  state: 'Maharashtra',
  district: 'Nashik',
  village: 'Pimpalgaon Baswant',
  primaryFarm: 'Pimpalgaon Baswant',
  totalLandAcres: 8.5,
  language: DEFAULT_LANGUAGE,
  theme: DEFAULT_THEME,
  currency: DEFAULT_CURRENCY,
  unit: DEFAULT_UNIT,
  avatarUrl: '',
  notifications: {
    inApp: true,
    push: true,
    priceAlerts: true,
    weeklySummary: false,
  },
};

// Season option list used throughout the UI (type + year label).
export const SEASON_OPTIONS = [
  { id: 'kharif', label: 'Kharif' },
  { id: 'rabi', label: 'Rabi' },
  { id: 'zaid', label: 'Zaid' },
];

export const CHART_COLORS = {
  income: '#16A34A',
  expenses: '#DC2626',
  profit: '#14532D',
};
