/**
 * Перевірка Bearer-токена і ролі для захищених маршрутів (ADD-01, REQ-F-003, REQ-F-006,
 * REQ-NF-003). Роль береться лише з облікового запису на сервері, заголовки і тіло запиту
 * на неї не впливають. Кожна відмова пишеться в лог як ACCESS_DENIED REJECTED.
 * @module middleware/auth
 */
const { ApiError } = require('../errors');
const { EVENT_TYPES, STATUSES } = require('../logging/events');

const BEARER = /^Bearer ([^\s]+)$/;

/**
 * Middleware перевірки доступу, які повертає
 * {@link module:middleware/auth~createAuthMiddleware}.
 * @namespace AuthMiddleware
 * @memberof module:middleware/auth
 * @inner
 */

/**
 * Створює middleware автентифікації та перевірки ролі (RBAC).
 * @param {object} deps залежності
 * @param {module:services/authService~AuthService} deps.authService перевірка токена
 * @param {module:logging/logger~Logger} deps.logger операційний лог
 * @returns {module:middleware/auth~AuthMiddleware} middleware requireAuth і requireRole
 */
function createAuthMiddleware({ authService, logger }) {
  function deny(req, userId, reason) {
    logger.log({
      event_type: EVENT_TYPES.ACCESS_DENIED,
      status: STATUSES.REJECTED,
      user_id: userId,
      entity_ids: { method: req.method, path: req.originalUrl },
      reason,
    });
  }

  /**
   * Пропускає запит лише з дійсним заголовком Authorization: Bearer токен і кладе
   * користувача в req.user ({@link PublicUser}).
   * Помилку передає в next, а не кидає.
   * @memberof module:middleware/auth~AuthMiddleware
   * @param {object} req запит Express
   * @param {object} _res відповідь Express, не використовується
   * @param {function} next наступний обробник
   * @returns {void}
   * @throws {ApiError} 401 UNAUTHORIZED через next, якщо токена немає або він недійсний
   */
  function requireAuth(req, _res, next) {
    const match = BEARER.exec(req.get('Authorization') || '');
    const user = match ? authService.authenticate(match[1]) : null;
    if (!user) {
      deny(req, null, match ? 'Недійсний токен доступу' : 'Токен доступу відсутній');
      return next(new ApiError(401, 'UNAUTHORIZED', 'Потрібна автентифікація'));
    }
    req.user = user;
    return next();
  }

  /**
   * Створює middleware, який пропускає лише користувача з потрібною роллю.
   * Ставиться після requireAuth, бо читає req.user.
   * @memberof module:middleware/auth~AuthMiddleware
   * @param {('USER'|'ADMIN')} role дозволена роль
   * @returns {function} middleware Express
   * @throws {ApiError} 403 FORBIDDEN через next, якщо роль користувача інша
   */
  function requireRole(role) {
    return function checkRole(req, _res, next) {
      if (req.user.role !== role) {
        deny(req, req.user.id, `Операція доступна лише ролі ${role}, роль користувача ${req.user.role}`);
        return next(new ApiError(403, 'FORBIDDEN', 'Доступ заборонено'));
      }
      return next();
    };
  }

  return { requireAuth, requireRole };
}

module.exports = { createAuthMiddleware };
