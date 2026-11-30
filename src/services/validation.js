/**
 * Спільні перевірки полів запитів за схемами openapi.yaml. Усі функції чисті і нічого не кидають.
 * @module services/validation
 */

// Формат email: локальна частина, @, домен з крапкою, без пробілів.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// date-time за RFC 3339 з обов'язковим часовим поясом.
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
// Календарна дата YYYY-MM-DD (OpenAPI format: date).
const DATE = /^\d{4}-\d{2}-\d{2}$/;
// Додатне ціле число, записане рядком, без нулів попереду, знаків і дробової частини.
const POSITIVE_INT_STRING = /^[1-9]\d*$/;

/**
 * Перевіряє формат email. Перевірка спрощена, довжину перевіряє викликач.
 * @param {*} v значення поля
 * @returns {boolean} true якщо це рядок вигляду локальна частина@домен.зона без пробілів
 */
const isEmail = (v) => typeof v === 'string' && EMAIL.test(v);

/**
 * Перевіряє, що значення є цілим числом від 1. Рядок '5' не підходить.
 * @param {*} v значення поля
 * @returns {boolean} true для цілих чисел від 1
 */
const isPositiveInt = (v) => Number.isInteger(v) && v >= 1;

/**
 * Перевіряє, що значення є рядком потрібної довжини.
 * @param {*} v значення поля
 * @param {number} min мінімальна довжина включно
 * @param {number} max максимальна довжина включно
 * @returns {boolean} true якщо це рядок довжиною від min до max
 */
const isText = (v, min, max) => typeof v === 'string' && v.length >= min && v.length <= max;

/**
 * Перевіряє date-time за RFC 3339 з обов'язковим часовим поясом, наприклад
 * 2026-11-13T18:00:00Z або 2026-11-13T20:00:00+02:00.
 * @param {*} v значення поля
 * @returns {boolean} true якщо формат правильний і дата розбирається
 */
const isDateTime = (v) => typeof v === 'string' && DATE_TIME.test(v) && !Number.isNaN(Date.parse(v));

/**
 * Перевіряє, що рядок записує ціле число від 1 без нулів попереду, знаків і дробової частини.
 * Потрібно для параметрів рядка запиту, які завжди приходять рядками.
 * @param {*} v значення параметра
 * @returns {boolean} true для рядків на кшталт '1' або '42'
 */
const isPositiveIntString = (v) => typeof v === 'string' && POSITIVE_INT_STRING.test(v);

/**
 * Перевіряє дату YYYY-MM-DD, яка справді існує в календарі. Неіснуючу дату (2026-02-29,
 * 2026-11-31) Date або не розбирає, або переносить на інший день, тому розібрана дата має
 * збігтися з рядком.
 * @param {*} v значення параметра
 * @returns {boolean} true для існуючої дати у форматі YYYY-MM-DD
 */
function isCalendarDate(v) {
  if (typeof v !== 'string' || !DATE.test(v)) return false;
  const parsed = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(v);
}

/**
 * Вибирає з тіла лише дозволені поля, які справді передано. Решта полів, наприклад capacity
 * у запиті на створення залу, відкидаються.
 * @param {object} body тіло запиту
 * @param {string[]} keys дозволені поля
 * @returns {object} новий об'єкт лише з дозволеними полями, значення яких не undefined
 */
function pick(body, keys) {
  return Object.fromEntries(keys.filter((k) => body[k] !== undefined).map((k) => [k, body[k]]));
}

/**
 * Знаходить обов'язкові поля, яких немає.
 * @param {object} fields поля запиту після {@link module:services/validation~pick}
 * @param {string[]} keys обов'язкові поля
 * @returns {string[]} повідомлення виду "назва: обов'язкове поле", порожній масив якщо все є
 */
function missing(fields, keys) {
  return keys.filter((k) => !(k in fields)).map((k) => `${k}: обов'язкове поле`);
}

module.exports = {
  isEmail, isPositiveInt, isPositiveIntString, isText, isDateTime, isCalendarDate, pick, missing,
};
