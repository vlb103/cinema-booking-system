/**
 * Спільні помічники маршрутів.
 * @module routes/helpers
 */

/**
 * Розбирає ID зі шляху. Нечисловий ID дає NaN, на який сервіс відповідає 404 NOT_FOUND.
 * @param {string} value параметр шляху
 * @returns {number} ціле число або NaN
 */
function parseId(value) {
  return /^\d+$/.test(value) ? Number(value) : NaN;
}

/**
 * Обгортає виклик сервісу в обробник маршруту, який віддає результат як JSON із заданим кодом.
 * Виняток сервісу Express 5 сам передає в обробник помилок, тому try/catch тут не потрібен.
 * Підходить лише для синхронних сервісів.
 * @param {number} status HTTP-статус успішної відповіді
 * @param {function(object): *} handler функція, яка отримує запит і повертає тіло відповіді
 * @returns {function} обробник маршруту Express
 */
function respond(status, handler) {
  return (req, res) => {
    res.status(status).json(handler(req));
  };
}

/**
 * Тіло запиту або порожній об'єкт, якщо тіла немає.
 * @param {object} req запит Express
 * @returns {object} тіло запиту
 */
const bodyOf = (req) => req.body || {};

module.exports = { parseId, respond, bodyOf };
