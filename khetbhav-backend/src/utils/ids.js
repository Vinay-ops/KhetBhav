// Identifier helpers. All domain rows use UUID primary keys.

const { randomUUID } = require('crypto');

function newId() {
  return randomUUID();
}

module.exports = { newId };
