/**
 * Доступ до таблиці sessions, разом з транзакціями зміни і каскадного скасування сеансу.
 * @module db/repositories/sessionsRepository
 */
const { immediateTransaction, updateColumns } = require('./sql');

/**
 * Перетворює рядок БД на {@link Session}.
 * @param {object} row рядок таблиці sessions
 * @returns {Session} сеанс у форматі API
 */
function toSession(row) {
  return {
    id: row.id,
    filmId: row.film_id,
    hallId: row.hall_id,
    startTime: row.start_time,
    status: row.status,
    cancellationReason: row.cancellation_reason,
  };
}

const COLUMNS = { filmId: 'film_id', hallId: 'hall_id', startTime: 'start_time' };

/**
 * Методи репозиторію сеансів, які повертає
 * {@link module:db/repositories/sessionsRepository~createSessionsRepository}.
 * @namespace SessionsRepository
 * @memberof module:db/repositories/sessionsRepository
 * @inner
 */

/**
 * Створює репозиторій сеансів.
 * @param {Database} db з'єднання
 * @returns {module:db/repositories/sessionsRepository~SessionsRepository} репозиторій
 */
function createSessionsRepository(db) {
  /**
   * Знаходить сеанс за ID, зокрема скасований.
   * @memberof module:db/repositories/sessionsRepository~SessionsRepository
   * @param {number} id ID сеансу
   * @returns {?Session} сеанс або null
   */
  function findSessionById(id) {
    const row = db.prepare('SELECT * FROM sessions WHERE id = ?').get(id);
    return row ? toSession(row) : null;
  }

  const countActiveBookings = (sessionId) => db.prepare("SELECT COUNT(*) AS n FROM bookings WHERE session_id = ? AND status = 'ACTIVE'")
    .get(sessionId).n;

  return {
    /**
     * Активні сеанси, які ще не почалися, за часом початку (ADD-12). Час зберігається
     * в ISO-8601 UTC, тому рядкове порівняння відповідає порівнянню часу.
     * @memberof module:db/repositories/sessionsRepository~SessionsRepository
     * @param {string} nowIso поточний час ISO-8601 UTC
     * @param {object} [criteria={}] необов'язкові фільтри (REQ-F-021, REQ-F-022)
     * @param {string} [criteria.from] початок доби включно, задається разом з to
     * @param {string} [criteria.to] кінець доби не включно
     * @param {number} [criteria.filmId] ID фільму
     * @returns {object[]} рядки з полями сеансу, фільму і залу у форматі snake_case
     */
    listUpcomingActiveSessions(nowIso, { from, to, filmId } = {}) {
      const conditions = ["s.status = 'ACTIVE'", 's.start_time > ?'];
      const params = [nowIso];
      if (from !== undefined) {
        conditions.push('s.start_time >= ?', 's.start_time < ?');
        params.push(from, to);
      }
      if (filmId !== undefined) {
        conditions.push('s.film_id = ?');
        params.push(filmId);
      }
      return db.prepare(`
        SELECT s.id, s.start_time, s.status,
               f.id AS film_id, f.title, f.duration_minutes, f.description,
               h.id AS hall_id, h.name AS hall_name
          FROM sessions s
          JOIN films f ON f.id = s.film_id
          JOIN halls h ON h.id = s.hall_id
         WHERE ${conditions.join(' AND ')}
         ORDER BY s.start_time, s.id
      `).all(...params);
    },

    findSessionById,

    /**
     * Додає активний сеанс.
     * @memberof module:db/repositories/sessionsRepository~SessionsRepository
     * @param {{filmId: number, hallId: number, startTime: string}} session перевірені поля,
     *   startTime в UTC
     * @returns {Session} створений сеанс
     */
    createSession({ filmId, hallId, startTime }) {
      const id = Number(db.prepare("INSERT INTO sessions (film_id, hall_id, start_time, status) VALUES (?, ?, ?, 'ACTIVE')")
        .run(filmId, hallId, startTime).lastInsertRowid);
      return findSessionById(id);
    },

    /**
     * Змінює сеанс, лише якщо на нього немає активних бронювань (REQ-F-016, REQ-F-017).
     * Перевірка і зміна йдуть в одній транзакції, щоб між ними не з'явилося нове бронювання.
     * @memberof module:db/repositories/sessionsRepository~SessionsRepository
     * @function updateSessionIfNoActiveBookings
     * @param {number} id ID сеансу
     * @param {object} fields нові filmId, hallId або startTime
     * @returns {{blocked: boolean, session: (Session|undefined)}} blocked true якщо зміну
     *   заблоковано, інакше session після зміни
     */
    updateSessionIfNoActiveBookings: immediateTransaction(db, (id, fields) => {
      if (countActiveBookings(id) > 0) return { blocked: true };
      updateColumns(db, 'sessions', COLUMNS, id, fields);
      return { blocked: false, session: findSessionById(id) };
    }),

    /**
     * Скасовує сеанс і каскадно всі його активні бронювання в одній транзакції
     * (REQ-F-018, REQ-F-019). Місця звільняються, бронювання лишаються в історії зі статусом
     * CANCELLED і причиною.
     * @memberof module:db/repositories/sessionsRepository~SessionsRepository
     * @function cancelSessionCascade
     * @param {{sessionId: number, reason: string, cancelledAt: string}} params ID сеансу,
     *   причина і час скасування
     * @returns {{session: Session, bookingIds: number[]}} скасований сеанс і ID скасованих
     *   бронювань
     */
    cancelSessionCascade: immediateTransaction(db, ({ sessionId, reason, cancelledAt }) => {
      const bookingIds = db.prepare("SELECT id FROM bookings WHERE session_id = ? AND status = 'ACTIVE' ORDER BY id")
        .all(sessionId).map((r) => r.id);
      db.prepare(`UPDATE bookings SET status = 'CANCELLED', cancelled_at = ?, cancellation_reason = ?
                   WHERE session_id = ? AND status = 'ACTIVE'`).run(cancelledAt, reason, sessionId);
      db.prepare('UPDATE booking_seats SET active = 0 WHERE session_id = ? AND active = 1').run(sessionId);
      db.prepare("UPDATE sessions SET status = 'CANCELLED', cancellation_reason = ? WHERE id = ?").run(reason, sessionId);
      return { session: findSessionById(sessionId), bookingIds };
    }),
  };
}

module.exports = { createSessionsRepository, toSession };
