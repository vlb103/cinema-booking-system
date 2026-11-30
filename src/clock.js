/**
 * Джерело поточного часу. У тестах підміняється фіктивним годинником (tests/helpers/clock.js),
 * тому сервіси беруть час лише через переданий їм годинник.
 * @module clock
 */

/**
 * Системний годинник, який повертає реальний поточний час.
 * @type {Clock}
 */
const systemClock = {
  now: () => new Date(),
};

/**
 * Поточний час у форматі ISO-8601 UTC, у якому він зберігається в БД і лозі.
 * @param {Clock} clock джерело часу
 * @returns {string} рядок на кшталт 2026-11-13T18:00:00.000Z
 */
function isoNow(clock) {
  return clock.now().toISOString();
}

module.exports = { systemClock, isoNow };
