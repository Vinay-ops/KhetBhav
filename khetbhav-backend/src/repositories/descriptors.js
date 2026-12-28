// Table descriptors shared by the memory and PostgreSQL repository drivers.
//
// A descriptor names the physical table, its logical (camelCase) columns, the
// primary key and any JSON columns. Both drivers derive their SQL/object
// mapping from this single source, which keeps behaviour identical between the
// in-memory development store and a real PostgreSQL database.

function toSnake(value) {
  return value.replace(/[A-Z]/g, (match) => `_${match.toLowerCase()}`);
}

function toCamel(value) {
  return value.replace(/_([a-z0-9])/g, (_, char) => char.toUpperCase());
}

const descriptors = {
  users: {
    table: 'users',
    primaryKey: 'id',
    columns: [
      'id', 'firebaseUid', 'email', 'name', 'mobile', 'shortName', 'state',
      'district', 'village', 'avatarUrl', 'disabled',
      'createdAt', 'updatedAt',
    ],
  },
  preferences: {
    table: 'user_preferences',
    primaryKey: 'userId',
    columns: [
      'userId', 'language', 'theme', 'currency', 'unit', 'notifyInApp',
      'notifyPush', 'notifyPriceAlerts', 'notifyWeeklySummary',
      'createdAt', 'updatedAt',
    ],
  },
  farms: {
    table: 'farms',
    primaryKey: 'id',
    columns: [
      'id', 'userId', 'name', 'village', 'district', 'state',
      'totalAreaAcres', 'createdAt', 'updatedAt',
    ],
  },
  crops: {
    table: 'crops',
    primaryKey: 'id',
    columns: [
      'id', 'userId', 'farmId', 'name', 'variety', 'season', 'cultivationStatus',
      'areaAcres', 'sowingDate', 'expectedHarvestDate', 'location', 'farmName',
      'imageUrl', 'createdAt', 'updatedAt',
    ],
  },
  cropSeasons: {
    table: 'crop_seasons',
    primaryKey: 'id',
    columns: [
      'id', 'userId', 'cropId', 'season', 'year', 'areaAcres', 'createdAt', 'updatedAt',
    ],
  },
  expenses: {
    table: 'expenses',
    primaryKey: 'id',
    columns: [
      'id', 'userId', 'cropId', 'categoryId', 'description', 'amount',
      'txnDate', 'createdAt', 'updatedAt',
    ],
  },
  sales: {
    table: 'sales',
    primaryKey: 'id',
    columns: [
      'id', 'userId', 'cropId', 'description', 'quantity', 'unit',
      'pricePerUnit', 'amount', 'txnDate', 'mandi', 'buyer', 'createdAt', 'updatedAt',
    ],
  },
  mandiMarkets: {
    table: 'mandi_markets',
    primaryKey: 'id',
    columns: ['id', 'name', 'district', 'state', 'createdAt', 'updatedAt'],
  },
  mandiPrices: {
    table: 'mandi_prices',
    primaryKey: 'id',
    columns: [
      'id', 'mandiId', 'mandiName', 'district', 'state', 'commodity', 'variety',
      'minPrice', 'maxPrice', 'modalPrice', 'transportCostPerQtl', 'priceDate',
      'distanceKm', 'source', 'isDemonstration', 'recordedByUserId',
      'createdAt', 'updatedAt',
    ],
  },
  priceAlerts: {
    table: 'price_alerts',
    primaryKey: 'id',
    columns: [
      'id', 'userId', 'cropName', 'mandi', 'condition', 'targetPrice',
      'currentPrice', 'enabled', 'lastTriggeredAt', 'lastTriggeredPrice',
      'createdAt', 'updatedAt',
    ],
  },
  notifications: {
    table: 'notifications',
    primaryKey: 'id',
    jsonColumns: ['payload'],
    columns: [
      'id', 'userId', 'alertId', 'type', 'title', 'body', 'payload', 'status',
      'createdAt', 'updatedAt',
    ],
  },
};

module.exports = { descriptors, toSnake, toCamel };
