/**
 * Типи подій і статуси операційного логу (REQ-LOG-001, REQ-LOG-002).
 * Значення зафіксовані тестами логування, змінювати їх не можна.
 * @module logging/events
 */

/**
 * Типи подій для поля event_type.
 * @readonly
 * @enum {string}
 */
const EVENT_TYPES = Object.freeze({
  ADMIN_INITIALIZED: 'ADMIN_INITIALIZED',
  USER_REGISTERED: 'USER_REGISTERED',
  USER_LOGIN: 'USER_LOGIN',
  ACCESS_DENIED: 'ACCESS_DENIED',
  SYSTEM_ERROR: 'SYSTEM_ERROR',
  SESSIONS_LISTED: 'SESSIONS_LISTED',
  // Наступні раунди
  BOOKING_CREATED: 'BOOKING_CREATED',
  BOOKING_CANCELLED: 'BOOKING_CANCELLED',
  FILM_CREATED: 'FILM_CREATED',
  FILM_UPDATED: 'FILM_UPDATED',
  HALL_CREATED: 'HALL_CREATED',
  SESSION_CREATED: 'SESSION_CREATED',
  SESSION_UPDATED: 'SESSION_UPDATED',
  SESSION_CANCELLED: 'SESSION_CANCELLED',
});

/**
 * Результат операції для поля status.
 * @readonly
 * @enum {string}
 */
const STATUSES = Object.freeze({ SUCCESS: 'SUCCESS', REJECTED: 'REJECTED', ERROR: 'ERROR' });

module.exports = { EVENT_TYPES, STATUSES };
