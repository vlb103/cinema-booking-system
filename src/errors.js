/**
 * Помилки застосунку.
 * @module errors
 */

/**
 * Очікувана помилка бізнес-логіки або валідації. Обробник помилок
 * ({@link module:middleware/errorHandler}) перетворює її на відповідь у моделі Error
 * з openapi.yaml (ADD-03) з тим самим HTTP-статусом.
 * @extends Error
 */
class ApiError extends Error {
  /**
   * @param {number} status HTTP-статус відповіді, наприклад 400, 404, 409
   * @param {string} code машинний код помилки з openapi.yaml, наприклад SEATS_TAKEN
   * @param {string} message повідомлення для людини
   * @param {string[]} [details=[]] уточнення, зазвичай по одному на некоректне поле
   */
  constructor(status, code, message, details = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

module.exports = { ApiError };
