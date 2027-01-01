// User profile, farm information and preferences.
//
// Identity (name/contact) lives in `users`, farm information in `farms` and
// application preferences in `user_preferences`. The API exposes a single
// merged profile shape and distributes writes to the right table - avoiding
// duplicated business data.

const { getRepositories } = require('../repositories');
const { newId } = require('../utils/ids');
const ApiError = require('../utils/ApiError');
const { toSafeNumber } = require('../utils/numbers');
const { DEFAULT_PREFERENCES, LANGUAGES, THEMES, CURRENCIES } = require('../constants');

const USER_FIELDS = ['name', 'shortName', 'mobile', 'email', 'state', 'district', 'village', 'avatarUrl'];
const PREFERENCE_FIELDS = ['language', 'theme', 'currency', 'unit'];
const NOTIFICATION_MAP = {
  inApp: 'notifyInApp',
  push: 'notifyPush',
  priceAlerts: 'notifyPriceAlerts',
  weeklySummary: 'notifyWeeklySummary',
};

function nowIso() {
  return new Date().toISOString();
}

async function ensureDefaultFarm(userId, name = 'My Farm', repos = getRepositories()) {
  const { farms } = repos;
  const existing = await farms.findOne({ userId });
  if (existing) return existing;
  return farms.insert({
    id: newId(),
    userId,
    name,
    village: '',
    district: '',
    state: '',
    totalAreaAcres: 0,
  });
}

async function ensurePreferences(userId, repos = getRepositories()) {
  const { preferences } = repos;
  const existing = await preferences.findById(userId);
  if (existing) return existing;
  return preferences.insert({ userId, ...DEFAULT_PREFERENCES });
}

function isFirebaseUidUniqueViolation(error) {
  return error?.code === '23505' && error?.constraint === 'users_firebase_uid_key';
}

/**
 * Find or create the local user record for a verified identity.
 * Called on every authenticated request, so it must be cheap when the record
 * already exists.
 */
async function provisionUser(identity) {
  const repos = getRepositories();
  const { users } = repos;
  const firebaseUid = identity.firebaseUid || identity.subject;
  let user = await users.findOne({ firebaseUid });

  if (!user) {
    const email = identity.email || null;
    const fallbackName = (identity.name || (email ? email.split('@')[0] : '') || 'KhetBhav Farmer').trim();
    const withTransaction = repos.withTransaction || (async (handler) => handler(repos));

    try {
      user = await withTransaction(async (txRepos) => {
        const created = await txRepos.users.insert({
          id: newId(),
          firebaseUid,
          email,
          name: fallbackName,
          shortName: fallbackName.split(' ')[0],
          mobile: '',
          state: '',
          district: '',
          village: '',
          avatarUrl: '',
          disabled: false,
        });
        await ensureDefaultFarm(created.id, 'My Farm', txRepos);
        await ensurePreferences(created.id, txRepos);
        return created;
      });
    } catch (error) {
      if (isFirebaseUidUniqueViolation(error)) {
        const existing = await users.findOne({ firebaseUid });
        if (existing) return existing;
      }
      throw error;
    }
  } else if (identity.email && user.email !== identity.email) {
    // Keep the local copy of the contact email in step with the provider.
    user = await users.update(user.id, { email: identity.email });
  }

  return user;
}

function mergeProfile(user, farm, prefs) {
  const preferences = prefs || {};
  return {
    id: user.id,
    name: user.name || '',
    shortName: user.shortName || '',
    mobile: user.mobile || '',
    email: user.email || '',
    state: user.state || '',
    district: user.district || '',
    village: user.village || '',
    avatarUrl: user.avatarUrl || '',
    primaryFarm: farm?.name || '',
    totalLandAcres: toSafeNumber(farm?.totalAreaAcres, 0),
    language: preferences.language || DEFAULT_PREFERENCES.language,
    theme: preferences.theme || DEFAULT_PREFERENCES.theme,
    currency: preferences.currency || DEFAULT_PREFERENCES.currency,
    unit: preferences.unit || DEFAULT_PREFERENCES.unit,
    notifications: {
      inApp: preferences.notifyInApp ?? DEFAULT_PREFERENCES.notifyInApp,
      push: preferences.notifyPush ?? DEFAULT_PREFERENCES.notifyPush,
      priceAlerts: preferences.notifyPriceAlerts ?? DEFAULT_PREFERENCES.notifyPriceAlerts,
      weeklySummary: preferences.notifyWeeklySummary ?? DEFAULT_PREFERENCES.notifyWeeklySummary,
    },
  };
}

async function getProfile(userId) {
  const { users, farms, preferences } = getRepositories();
  const user = await users.findById(userId);
  if (!user) throw ApiError.notFound('User profile not found.');
  const farm = await ensureDefaultFarm(userId, user.shortName ? `${user.shortName}'s Farm` : 'My Farm');
  const prefs = await ensurePreferences(userId);
  return mergeProfile(user, farm, prefs);
}

async function updateProfile(userId, patch = {}) {
  const { users, farms, preferences } = getRepositories();
  const user = await users.findById(userId);
  if (!user) throw ApiError.notFound('User profile not found.');

  const userPatch = {};
  for (const field of USER_FIELDS) {
    if (patch[field] !== undefined) userPatch[field] = patch[field];
  }
  if (Object.keys(userPatch).length > 0) await users.update(userId, userPatch);

  const farm = await ensureDefaultFarm(userId);
  const farmPatch = {};
  if (patch.primaryFarm !== undefined) farmPatch.name = String(patch.primaryFarm).trim();
  if (patch.totalLandAcres !== undefined) farmPatch.totalAreaAcres = toSafeNumber(patch.totalLandAcres);
  if (typeof patch.state === 'string') farmPatch.state = patch.state;
  if (typeof patch.district === 'string') farmPatch.district = patch.district;
  if (typeof patch.village === 'string') farmPatch.village = patch.village;
  if (Object.keys(farmPatch).length > 0) await farms.update(farm.id, farmPatch);

  const prefPatch = {};
  for (const field of PREFERENCE_FIELDS) {
    if (patch[field] !== undefined) prefPatch[field] = patch[field];
  }
  if (patch.notifications && typeof patch.notifications === 'object') {
    for (const [clientKey, column] of Object.entries(NOTIFICATION_MAP)) {
      if (patch.notifications[clientKey] !== undefined) {
        prefPatch[column] = Boolean(patch.notifications[clientKey]);
      }
    }
  }
  if (Object.keys(prefPatch).length > 0) {
    await ensurePreferences(userId);
    await preferences.update(userId, prefPatch);
  }

  return getProfile(userId);
}

async function getPreferences(userId) {
  const prefs = await ensurePreferences(userId);
  return {
    language: prefs.language || DEFAULT_PREFERENCES.language,
    theme: prefs.theme || DEFAULT_PREFERENCES.theme,
    currency: prefs.currency || DEFAULT_PREFERENCES.currency,
    unit: prefs.unit || DEFAULT_PREFERENCES.unit,
    notifications: {
      inApp: prefs.notifyInApp ?? DEFAULT_PREFERENCES.notifyInApp,
      push: prefs.notifyPush ?? DEFAULT_PREFERENCES.notifyPush,
      priceAlerts: prefs.notifyPriceAlerts ?? DEFAULT_PREFERENCES.notifyPriceAlerts,
      weeklySummary: prefs.notifyWeeklySummary ?? DEFAULT_PREFERENCES.notifyWeeklySummary,
    },
    updatedAt: prefs.updatedAt || null,
  };
}

async function updatePreferences(userId, patch = {}) {
  const { preferences } = getRepositories();
  await ensurePreferences(userId);
  const prefPatch = {};
  for (const field of PREFERENCE_FIELDS) {
    if (patch[field] !== undefined) prefPatch[field] = patch[field];
  }
  if (patch.notifications && typeof patch.notifications === 'object') {
    for (const [clientKey, column] of Object.entries(NOTIFICATION_MAP)) {
      if (patch.notifications[clientKey] !== undefined) {
        prefPatch[column] = Boolean(patch.notifications[clientKey]);
      }
    }
  }
  if (Object.keys(prefPatch).length > 0) await preferences.update(userId, prefPatch);
  return getPreferences(userId);
}

/**
 * Delete all of a user's application data (crops, financial history, alerts).
 * Exposed only through a development-only endpoint - never in production.
 */
async function resetUserData(userId) {
  const repos = getRepositories();
  await repos.expenses.removeWhere({ userId });
  await repos.sales.removeWhere({ userId });
  await repos.crops.removeWhere({ userId });
  await repos.cropSeasons.removeWhere({ userId });
  await repos.priceAlerts.removeWhere({ userId });
  await repos.notifications.removeWhere({ userId });
  return true;
}

module.exports = {
  provisionUser,
  getProfile,
  updateProfile,
  getPreferences,
  updatePreferences,
  resetUserData,
  ensureDefaultFarm,
  ensurePreferences,
  isValidLanguage: (value) => LANGUAGES.includes(value),
  isValidTheme: (value) => THEMES.includes(value),
  isValidCurrency: (value) => CURRENCIES.includes(value),
};
