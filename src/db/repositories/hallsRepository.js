/**
 * Доступ до таблиці halls.
 * @module db/repositories/hallsRepository
 */

/**
 * Перетворює рядок БД на {@link Hall}. Місткість не зберігається, а рахується (ADD-07).
 * @param {{id: number, name: string, rows_count: number, seats_per_row: number}} row
 *   рядок таблиці halls
 * @returns {Hall} зал у форматі API
 */
function toHall(row) {
  return {
    id: row.id,
    name: row.name,
    rowsCount: row.rows_count,
    seatsPerRow: row.seats_per_row,
    capacity: row.rows_count * row.seats_per_row,
  };
}

/**
 * Методи репозиторію залів, які повертає
 * {@link module:db/repositories/hallsRepository~createHallsRepository}.
 * @namespace HallsRepository
 * @memberof module:db/repositories/hallsRepository
 * @inner
 */

/**
 * Створює репозиторій залів.
 * @param {Database} db з'єднання
 * @returns {module:db/repositories/hallsRepository~HallsRepository} репозиторій
 */
function createHallsRepository(db) {
  /**
   * Знаходить зал за ID.
   * @memberof module:db/repositories/hallsRepository~HallsRepository
   * @param {number} id ID залу
   * @returns {?Hall} зал або null
   */
  function findHallById(id) {
    const row = db.prepare('SELECT * FROM halls WHERE id = ?').get(id);
    return row ? toHall(row) : null;
  }

  return {
    /**
     * Усі зали за зростанням ID.
     * @memberof module:db/repositories/hallsRepository~HallsRepository
     * @returns {Hall[]} зали
     */
    listHalls() {
      return db.prepare('SELECT * FROM halls ORDER BY id').all().map(toHall);
    },

    findHallById,

    /**
     * Додає зал.
     * @memberof module:db/repositories/hallsRepository~HallsRepository
     * @param {{name: string, rowsCount: number, seatsPerRow: number}} hall перевірені поля залу
     * @returns {Hall} створений зал
     */
    createHall({ name, rowsCount, seatsPerRow }) {
      const id = Number(db.prepare('INSERT INTO halls (name, rows_count, seats_per_row) VALUES (?, ?, ?)')
        .run(name, rowsCount, seatsPerRow).lastInsertRowid);
      return findHallById(id);
    },
  };
}

module.exports = { createHallsRepository, toHall };
