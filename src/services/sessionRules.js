/**
 * Правила часу і стану сеансу, спільні для бронювання і скасування.
 * @module services/sessionRules
 */

/**
 * Перевіряє, чи сеанс уже почався. Момент початку вже вважається початком, тобто умова
 * T поточний >= T сеансу (REQ-F-012, BDD-сценарій 4, ADD-06, ADD-12).
 * @param {{startTime: string}} session сеанс з часом початку ISO-8601
 * @param {Date} now поточний час
 * @returns {boolean} true якщо сеанс почався або минув
 */
function hasStarted(session, now) {
  return now >= new Date(session.startTime);
}

/**
 * Перевіряє, чи можна бронювати сеанс. Можна лише активний сеанс, який ще не почався (ADD-06).
 * @param {{status: string, startTime: string}} session сеанс
 * @param {Date} now поточний час
 * @returns {boolean} true якщо бронювання дозволене
 */
function isBookable(session, now) {
  return session.status === 'ACTIVE' && !hasStarted(session, now);
}

module.exports = { hasStarted, isBookable };
