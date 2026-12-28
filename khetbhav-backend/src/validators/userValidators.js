// User profile & preferences request schemas.
//
// The profile is a merged view of users + farms + user_preferences; writes are
// distributed to the correct table by usersService. Only these fields are
// accepted - a client can never change its own id or firebaseUid.

const { z, optionalString, languageEnum, themeEnum, currencyEnum, unitEnum } = require('./common');

const notificationSchema = z.object({
  inApp: z.boolean().optional(),
  push: z.boolean().optional(),
  priceAlerts: z.boolean().optional(),
  weeklySummary: z.boolean().optional(),
});

const profileBody = {
  name: z.string().trim().min(1).max(120).optional(),
  shortName: optionalString(60),
  mobile: z.string().trim().max(20).optional(),
  email: z.string().trim().email({ message: 'A valid email is required.' }).max(180).optional(),
  state: optionalString(120),
  district: optionalString(120),
  village: optionalString(120),
  avatarUrl: optionalString(2048),
  primaryFarm: optionalString(180),
  totalLandAcres: z.coerce.number().min(0).max(1000000).optional(),
  language: languageEnum.optional(),
  theme: themeEnum.optional(),
  currency: currencyEnum.optional(),
  unit: unitEnum.optional(),
  notifications: notificationSchema.optional(),
};

const updateProfileSchema = z.object(profileBody);

const updatePreferencesSchema = z.object({
  language: languageEnum.optional(),
  theme: themeEnum.optional(),
  currency: currencyEnum.optional(),
  unit: unitEnum.optional(),
  notifications: notificationSchema.optional(),
});

module.exports = { updateProfileSchema, updatePreferencesSchema, notificationSchema };
