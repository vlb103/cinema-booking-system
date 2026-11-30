/**
 * Доступ до таблиці films.
 * @module db/repositories/filmsRepository
 */
const { updateColumns } = require('./sql');

/**
 * Перетворює рядок БД на {@link Film}. Порожній опис у результат не потрапляє.
 * @param {{id: number, title: string, duration_minutes: number, description: ?string}} row
 *   рядок таблиці films
 * @returns {Film} фільм у форматі API
 */
function toFilm(row) {
  const film = { id: row.id, title: row.title, durationMinutes: row.duration_minutes };
  if (row.description != null) film.description = row.description;
  return film;
}

const COLUMNS = { title: 'title', durationMinutes: 'duration_minutes', description: 'description' };

/**
 * Методи репозиторію фільмів, які повертає
 * {@link module:db/repositories/filmsRepository~createFilmsRepository}.
 * @namespace FilmsRepository
 * @memberof module:db/repositories/filmsRepository
 * @inner
 */

/**
 * Створює репозиторій фільмів.
 * @param {Database} db з'єднання
 * @returns {module:db/repositories/filmsRepository~FilmsRepository} репозиторій
 */
function createFilmsRepository(db) {
  /**
   * Знаходить фільм за ID.
   * @memberof module:db/repositories/filmsRepository~FilmsRepository
   * @param {number} id ID фільму
   * @returns {?Film} фільм або null
   */
  function findFilmById(id) {
    const row = db.prepare('SELECT * FROM films WHERE id = ?').get(id);
    return row ? toFilm(row) : null;
  }

  return {
    /**
     * Усі фільми за зростанням ID.
     * @memberof module:db/repositories/filmsRepository~FilmsRepository
     * @returns {Film[]} фільми
     */
    listFilms() {
      return db.prepare('SELECT * FROM films ORDER BY id').all().map(toFilm);
    },

    findFilmById,

    /**
     * Додає фільм.
     * @memberof module:db/repositories/filmsRepository~FilmsRepository
     * @param {{title: string, durationMinutes: number, description: ?string}} film
     *   перевірені поля фільму
     * @returns {Film} створений фільм
     */
    createFilm({ title, durationMinutes, description = null }) {
      const id = Number(db.prepare('INSERT INTO films (title, duration_minutes, description) VALUES (?, ?, ?)')
        .run(title, durationMinutes, description).lastInsertRowid);
      return findFilmById(id);
    },

    /**
     * Змінює лише передані поля фільму (ADD-13).
     * @memberof module:db/repositories/filmsRepository~FilmsRepository
     * @param {number} id ID фільму
     * @param {object} fields нові значення title, durationMinutes або description
     * @returns {?Film} фільм після зміни
     */
    updateFilm(id, fields) {
      updateColumns(db, 'films', COLUMNS, id, fields);
      return findFilmById(id);
    },
  };
}

module.exports = { createFilmsRepository, toFilm };
