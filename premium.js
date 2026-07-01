const { PREMIUM_ROLE_NAME } = require('./config');

function isPremium(member) {
  if (!member) return false;
  return member.roles.cache.some((role) => role.name === PREMIUM_ROLE_NAME);
}

module.exports = { isPremium };
