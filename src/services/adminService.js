/**
 * Керування довідниками фільмів і залів та розкладом сеансів адміністратором
 * (REQ-F-015..REQ-F-019, ADD-07, ADD-08, ADD-11, ADD-13). Кожна операція, успішна чи відхилена,
 * пишеться в операційний лог з ID адміністратора (REQ-LOG-001 п.3).
 * @module services/adminService
 */
const { ApiError } = require('../errors');
const { isoNow } = require('../clock');
const { EVENT_TYPES, STATUSES } = require('../logging/events');
const {
  isPositiveInt, isText, isDateTime, pick, missing,
} = require('./validation');

const FILM_FIELDS = ['title', 'durationMinutes', 'description'];
const SESSION_FIELDS = ['filmId', 'hallId', 'startTime'];
const REASON_MAX = 500;

// Перевіряє лише передані поля фільму (для створення обов'язковість перевіряється окремо).
function filmFieldErrors(fields) {
  const details = [];
  if ('title' in fields && !isText(fields.title, 1, 200)) details.push('title: рядок від 1 до 200 символів');
  if ('durationMinutes' in fields && !isPositiveInt(fields.durationMinutes)) details.push('durationMinutes: ціле число від 1');
  if ('description' in fields && !isText(fields.description, 0, 2000)) details.push('description: рядок до 2000 символів');
  return details;
}

function sessionFieldErrors(fields) {
  const details = [];
  if ('filmId' in fields && !isPositiveInt(fields.filmId)) details.push('filmId: додатне ціле число');
  if ('hallId' in fields && !isPositiveInt(fields.hallId)) details.push('hallId: додатне ціле число');
  if ('startTime' in fields && !isDateTime(fields.startTime)) details.push('startTime: дата і час у форматі ISO-8601');
  return details;
}

// Часткове редагування: потрібне хоча б одне поле, перевіряються лише передані (ADD-13).
function partialUpdateErrors(fields, fieldErrors) {
  return Object.keys(fields).length ? fieldErrors(fields) : ['тіло запиту: потрібне хоча б одне поле'];
}

/**
 * Операції адміністратора, які повертає {@link module:services/adminService~createAdminService}.
 * Перший параметр user кожного методу це адміністратор з req.user, його ID іде в лог.
 * @namespace AdminService
 * @memberof module:services/adminService
 * @inner
 */

/**
 * Створює сервіс адміністратора.
 * @param {object} deps залежності
 * @param {module:db/repositories/filmsRepository~FilmsRepository} deps.filmsRepository фільми
 * @param {module:db/repositories/hallsRepository~HallsRepository} deps.hallsRepository зали
 * @param {module:db/repositories/sessionsRepository~SessionsRepository} deps.sessionsRepository
 *   сеанси
 * @param {module:logging/logger~Logger} deps.logger операційний лог
 * @param {Clock} deps.clock джерело часу
 * @returns {module:services/adminService~AdminService} сервіс адміністратора
 */
function createAdminService({
  filmsRepository, hallsRepository, sessionsRepository, logger, clock,
}) {
  function audit(user, eventType, status, entityIds, reason = null) {
    logger.log({
      event_type: eventType, status, user_id: user.id, entity_ids: entityIds, reason,
    });
  }

  function validationError(user, eventType, entityIds, details) {
    audit(user, eventType, STATUSES.REJECTED, entityIds, `Помилка валідації: ${details.join(', ')}`);
    return new ApiError(400, 'VALIDATION_ERROR', 'Некоректні дані запиту', details);
  }

  function notFound(user, eventType, entityIds, what) {
    audit(user, eventType, STATUSES.REJECTED, entityIds, `${what} не знайдено`);
    return new ApiError(404, 'NOT_FOUND', `${what} не знайдено`);
  }

  // Фільми

  /**
   * Додає фільм (REQ-F-015).
   * @memberof module:services/adminService~AdminService
   * @param {PublicUser} user адміністратор
   * @param {object} [body={}] тіло запиту FilmCreate, title і durationMinutes обов'язкові
   * @returns {Film} створений фільм
   * @throws {ApiError} 400 VALIDATION_ERROR якщо поля відсутні або некоректні
   */
  function createFilm(user, body = {}) {
    const fields = pick(body, FILM_FIELDS);
    const details = [...missing(fields, ['title', 'durationMinutes']), ...filmFieldErrors(fields)];
    if (details.length) throw validationError(user, EVENT_TYPES.FILM_CREATED, {}, details);
    const film = filmsRepository.createFilm(fields);
    audit(user, EVENT_TYPES.FILM_CREATED, STATUSES.SUCCESS, { filmId: film.id });
    return film;
  }

  /**
   * Частково змінює фільм, змінюються лише передані поля (REQ-F-015, ADD-13).
   * @memberof module:services/adminService~AdminService
   * @param {PublicUser} user адміністратор
   * @param {number} filmId ID фільму з шляху
   * @param {object} [body={}] тіло FilmUpdate, потрібне хоча б одне поле
   * @returns {Film} фільм після зміни
   * @throws {ApiError} 400 VALIDATION_ERROR якщо тіло порожнє або поле некоректне
   * @throws {ApiError} 404 NOT_FOUND якщо фільму немає
   */
  function updateFilm(user, filmId, body = {}) {
    const fields = pick(body, FILM_FIELDS);
    const details = partialUpdateErrors(fields, filmFieldErrors);
    if (details.length) throw validationError(user, EVENT_TYPES.FILM_UPDATED, { filmId }, details);
    if (!isPositiveInt(filmId) || !filmsRepository.findFilmById(filmId)) {
      throw notFound(user, EVENT_TYPES.FILM_UPDATED, { filmId }, 'Фільм');
    }
    const film = filmsRepository.updateFilm(filmId, fields);
    audit(user, EVENT_TYPES.FILM_UPDATED, STATUSES.SUCCESS, {
      filmId, fields: Object.keys(fields),
    });
    return film;
  }

  // Зали. Місткість з запиту ігнорується, її рахує сервер (ADD-07).

  /**
   * Додає зал з прямокутною схемою місць (REQ-F-015, ADD-07). Місткість з запиту ігнорується
   * і рахується сервером. Редагування залів у версії 1 немає.
   * @memberof module:services/adminService~AdminService
   * @param {PublicUser} user адміністратор
   * @param {object} [body={}] тіло HallCreate з name, rowsCount, seatsPerRow
   * @returns {Hall} створений зал
   * @throws {ApiError} 400 VALIDATION_ERROR якщо поля відсутні або некоректні
   */
  function createHall(user, body = {}) {
    const fields = pick(body, ['name', 'rowsCount', 'seatsPerRow']);
    const details = missing(fields, ['name', 'rowsCount', 'seatsPerRow']);
    if ('name' in fields && !isText(fields.name, 1, 100)) details.push('name: рядок від 1 до 100 символів');
    if ('rowsCount' in fields && !isPositiveInt(fields.rowsCount)) details.push('rowsCount: ціле число від 1');
    if ('seatsPerRow' in fields && !isPositiveInt(fields.seatsPerRow)) details.push('seatsPerRow: ціле число від 1');
    if (details.length) throw validationError(user, EVENT_TYPES.HALL_CREATED, {}, details);
    const hall = hallsRepository.createHall(fields);
    audit(user, EVENT_TYPES.HALL_CREATED, STATUSES.SUCCESS, { hallId: hall.id });
    return hall;
  }

  // Сеанси

  // Сеанс має існувати (інакше 404) і не бути скасованим (інакше 409 SESSION_ALREADY_CANCELLED,
  // ADD-11).
  function requireActiveSession(user, eventType, sessionId, cancelledMessage) {
    const ids = { sessionId };
    const session = isPositiveInt(sessionId) ? sessionsRepository.findSessionById(sessionId) : null;
    if (!session) throw notFound(user, eventType, ids, 'Сеанс');
    if (session.status === 'CANCELLED') {
      audit(user, eventType, STATUSES.REJECTED, ids, cancelledMessage);
      throw new ApiError(409, 'SESSION_ALREADY_CANCELLED', cancelledMessage);
    }
    return session;
  }

  // Причина обов'язкова, рядок з одних пробілів не рахується (REQ-F-018, ADD-11).
  const isValidReason = (reason) => isText(reason, 1, REASON_MAX) && reason.trim().length > 0;

  function requireFilmAndHall(user, eventType, entityIds, fields) {
    if ('filmId' in fields && !filmsRepository.findFilmById(fields.filmId)) throw notFound(user, eventType, entityIds, 'Фільм');
    if ('hallId' in fields && !hallsRepository.findHallById(fields.hallId)) throw notFound(user, eventType, entityIds, 'Зал');
  }

  // Час зберігається в UTC (ADD-07).
  function normalizeStartTime(fields) {
    return 'startTime' in fields ? { ...fields, startTime: new Date(fields.startTime).toISOString() } : fields;
  }

  /**
   * Додає сеанс у розклад (REQ-F-015). Час початку зберігається в UTC. Перетин сеансів
   * в одному залі у версії 1 не перевіряється (ADD-08).
   * @memberof module:services/adminService~AdminService
   * @param {PublicUser} user адміністратор
   * @param {object} [body={}] тіло SessionCreate з filmId, hallId, startTime
   * @returns {Session} створений сеанс
   * @throws {ApiError} 400 VALIDATION_ERROR якщо поля відсутні або некоректні
   * @throws {ApiError} 404 NOT_FOUND якщо фільму або залу немає
   */
  function createSession(user, body = {}) {
    const fields = pick(body, SESSION_FIELDS);
    const details = [...missing(fields, SESSION_FIELDS), ...sessionFieldErrors(fields)];
    if (details.length) throw validationError(user, EVENT_TYPES.SESSION_CREATED, {}, details);
    requireFilmAndHall(
      user,
      EVENT_TYPES.SESSION_CREATED,
      { filmId: fields.filmId, hallId: fields.hallId },
      fields,
    );
    // Перетин сеансів в одному залі у версії 1 не перевіряється (ADD-08).
    const session = sessionsRepository.createSession(normalizeStartTime(fields));
    audit(user, EVENT_TYPES.SESSION_CREATED, STATUSES.SUCCESS, {
      sessionId: session.id, filmId: session.filmId, hallId: session.hallId,
    });
    return session;
  }

  /**
   * Частково змінює час, зал або фільм сеансу (REQ-F-016). Зміна блокується, якщо на сеанс
   * є хоча б одне активне бронювання (REQ-F-017). Перевірка і зміна йдуть в одній транзакції.
   * @memberof module:services/adminService~AdminService
   * @param {PublicUser} user адміністратор
   * @param {number} sessionId ID сеансу з шляху
   * @param {object} [body={}] тіло SessionUpdate, потрібне хоча б одне поле
   * @returns {Session} сеанс після зміни
   * @throws {ApiError} 400 VALIDATION_ERROR якщо тіло порожнє або поле некоректне
   * @throws {ApiError} 404 NOT_FOUND якщо немає сеансу, нового фільму або залу
   * @throws {ApiError} 409 SESSION_ALREADY_CANCELLED якщо сеанс скасовано
   * @throws {ApiError} 409 SESSION_HAS_ACTIVE_BOOKINGS якщо на сеанс є активні бронювання
   */
  function updateSession(user, sessionId, body = {}) {
    const fields = pick(body, SESSION_FIELDS);
    const ids = { sessionId };
    const details = partialUpdateErrors(fields, sessionFieldErrors);
    if (details.length) throw validationError(user, EVENT_TYPES.SESSION_UPDATED, ids, details);
    requireActiveSession(user, EVENT_TYPES.SESSION_UPDATED, sessionId, 'Сеанс скасовано, редагування неможливе');
    requireFilmAndHall(user, EVENT_TYPES.SESSION_UPDATED, ids, fields);
    // Зміна дозволена лише без активних бронювань (REQ-F-016, REQ-F-017).
    const result = sessionsRepository.updateSessionIfNoActiveBookings(
      sessionId,
      normalizeStartTime(fields),
    );
    if (result.blocked) {
      audit(user, EVENT_TYPES.SESSION_UPDATED, STATUSES.REJECTED, ids, 'На сеанс є активні бронювання, зміна заблокована');
      throw new ApiError(409, 'SESSION_HAS_ACTIVE_BOOKINGS', 'На сеанс є активні бронювання, зміна заблокована');
    }
    audit(user, EVENT_TYPES.SESSION_UPDATED, STATUSES.SUCCESS, {
      sessionId, fields: Object.keys(fields),
    });
    return result.session;
  }

  /**
   * Явно скасовує сеанс з обов'язковою причиною (REQ-F-018). Усі активні бронювання сеансу
   * в тій самій транзакції стають CANCELLED з цією причиною і лишаються в історії (REQ-F-019),
   * клієнт бачить причину в кабінеті (REQ-F-020).
   * @memberof module:services/adminService~AdminService
   * @param {PublicUser} user адміністратор
   * @param {number} sessionId ID сеансу з шляху
   * @param {object} [body={}] тіло з полем reason, непорожній рядок до 500 символів
   * @returns {{session: Session, cancelledBookingsCount: number}} скасований сеанс і кількість
   *   скасованих разом з ним бронювань
   * @throws {ApiError} 400 VALIDATION_ERROR якщо причини немає або вона з одних пробілів
   * @throws {ApiError} 404 NOT_FOUND якщо сеансу немає
   * @throws {ApiError} 409 SESSION_ALREADY_CANCELLED якщо сеанс уже скасовано
   */
  function cancelSession(user, sessionId, body = {}) {
    const ids = { sessionId };
    const { reason } = body;
    if (!isValidReason(reason)) {
      throw validationError(user, EVENT_TYPES.SESSION_CANCELLED, ids, [`reason: непорожній рядок до ${REASON_MAX} символів`]);
    }
    requireActiveSession(user, EVENT_TYPES.SESSION_CANCELLED, sessionId, 'Сеанс уже скасовано');
    const result = sessionsRepository.cancelSessionCascade({
      sessionId, reason, cancelledAt: isoNow(clock),
    });
    audit(
      user,
      EVENT_TYPES.SESSION_CANCELLED,
      STATUSES.SUCCESS,
      { sessionId, bookingIds: result.bookingIds },
      reason,
    );
    return { session: result.session, cancelledBookingsCount: result.bookingIds.length };
  }

  return {
    /**
     * Усі фільми за зростанням ID.
     * @memberof module:services/adminService~AdminService
     * @function listFilms
     * @returns {Film[]} фільми
     */
    listFilms: () => filmsRepository.listFilms(),
    /**
     * Усі зали за зростанням ID.
     * @memberof module:services/adminService~AdminService
     * @function listHalls
     * @returns {Hall[]} зали
     */
    listHalls: () => hallsRepository.listHalls(),
    createFilm,
    updateFilm,
    createHall,
    createSession,
    updateSession,
    cancelSession,
  };
}

module.exports = { createAdminService };
