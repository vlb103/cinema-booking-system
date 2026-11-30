/**
 * Доступ до таблиць bookings і booking_seats з атомарним створенням і скасуванням бронювання.
 * @module db/repositories/bookingsRepository
 */
const { immediateTransaction } = require('./sql');

/**
 * Помилка створення бронювання, коли хоча б одне місце вже зайняте. Бронювання при цьому
 * не створено і жодне місце не зайняте (REQ-F-009, REQ-F-010). Сервіс перетворює її на
 * 409 SEATS_TAKEN.
 * @extends Error
 */
class SeatsTakenError extends Error {
  /**
   * @param {Seat[]} seats зайняті місця з запиту
   */
  constructor(seats) {
    super('Seats already taken');
    this.name = 'SeatsTakenError';
    this.seats = seats;
  }
}

const BOOKING_SELECT = `
  SELECT b.id, b.user_id, b.status, b.created_at, b.cancelled_at, b.cancellation_reason,
         s.id AS session_id, s.start_time, s.status AS session_status,
         f.title AS film_title, h.name AS hall_name
    FROM bookings b
    JOIN sessions s ON s.id = b.session_id
    JOIN films f ON f.id = s.film_id
    JOIN halls h ON h.id = s.hall_id`;

/**
 * Методи репозиторію бронювань, які повертає
 * {@link module:db/repositories/bookingsRepository~createBookingsRepository}.
 * @namespace BookingsRepository
 * @memberof module:db/repositories/bookingsRepository
 * @inner
 */

/**
 * Створює репозиторій бронювань.
 * @param {Database} db з'єднання
 * @returns {module:db/repositories/bookingsRepository~BookingsRepository} репозиторій
 */
function createBookingsRepository(db) {
  function seatsOf(bookingId) {
    return db.prepare('SELECT seat_row AS row, seat_number AS number FROM booking_seats WHERE booking_id = ? ORDER BY seat_row, seat_number')
      .all(bookingId);
  }

  function toBooking(row) {
    return {
      id: row.id,
      userId: row.user_id,
      status: row.status,
      seats: seatsOf(row.id),
      session: {
        id: row.session_id,
        startTime: row.start_time,
        status: row.session_status,
        filmTitle: row.film_title,
        hallName: row.hall_name,
      },
      createdAt: row.created_at,
      cancelledAt: row.cancelled_at,
      cancellationReason: row.cancellation_reason,
    };
  }

  function findTakenSeats(sessionId, seats) {
    const stmt = db.prepare('SELECT 1 FROM booking_seats WHERE session_id = ? AND seat_row = ? AND seat_number = ? AND active = 1');
    return seats.filter((s) => stmt.get(sessionId, s.row, s.number));
  }

  // Перевірка всіх місць і запис бронювання в одній транзакції (REQ-F-008, REQ-NF-001).
  // IMMEDIATE одразу бере блокування на запис, тому між перевіркою і записом
  // інше з'єднання не може зайняти ці місця. Унікальний індекс ux_active_seat є
  // останнім захистом від подвійного бронювання (REQ-NF-006).
  const createBookingTx = immediateTransaction(db, ({
    userId, sessionId, seats, createdAt,
  }) => {
    const taken = findTakenSeats(sessionId, seats);
    if (taken.length) throw new SeatsTakenError(taken);
    const bookingId = Number(db.prepare('INSERT INTO bookings (user_id, session_id, status, created_at) VALUES (?, ?, ?, ?)')
      .run(userId, sessionId, 'ACTIVE', createdAt).lastInsertRowid);
    const insertSeat = db.prepare('INSERT INTO booking_seats (booking_id, session_id, seat_row, seat_number, active) VALUES (?, ?, ?, ?, 1)');
    for (const s of seats) insertSeat.run(bookingId, sessionId, s.row, s.number);
    return bookingId;
  });

  const cancelBookingTx = immediateTransaction(db, ({ bookingId, cancelledAt }) => {
    const changed = db.prepare("UPDATE bookings SET status = 'CANCELLED', cancelled_at = ? WHERE id = ? AND status = 'ACTIVE'")
      .run(cancelledAt, bookingId).changes;
    if (changed) db.prepare('UPDATE booking_seats SET active = 0 WHERE booking_id = ?').run(bookingId);
    return changed > 0;
  });

  return {
    /**
     * Місця активних бронювань сеансу. Місця скасованих бронювань сюди не входять
     * (REQ-F-002, REQ-F-013).
     * @memberof module:db/repositories/bookingsRepository~BookingsRepository
     * @param {number} sessionId ID сеансу
     * @returns {Seat[]} зайняті місця
     */
    listTakenSeats(sessionId) {
      return db.prepare('SELECT seat_row AS row, seat_number AS number FROM booking_seats WHERE session_id = ? AND active = 1')
        .all(sessionId);
    },

    /**
     * Атомарно створює бронювання (REQ-F-008, REQ-NF-001). Усі місця перевіряються і
     * записуються в одній транзакції BEGIN IMMEDIATE. Якщо паралельний запит устиг зайняти
     * місце, спрацьовує унікальний індекс ux_active_seat, і це теж дає SeatsTakenError,
     * тому одне місце не можна забронювати двічі (REQ-NF-006).
     * @memberof module:db/repositories/bookingsRepository~BookingsRepository
     * @param {{userId: number, sessionId: number, seats: Seat[], createdAt: string}} params
     *   власник, сеанс, від 1 до 6 перевірених місць і час створення
     * @returns {number} ID створеного бронювання
     * @throws {module:db/repositories/bookingsRepository~SeatsTakenError} якщо хоча б одне
     *   місце зайняте
     */
    createBookingAtomic(params) {
      try {
        return createBookingTx(params);
      } catch (err) {
        if (err && err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
          throw new SeatsTakenError(findTakenSeats(params.sessionId, params.seats));
        }
        throw err;
      }
    },

    /**
     * Знаходить бронювання за ID разом з місцями і даними сеансу.
     * @memberof module:db/repositories/bookingsRepository~BookingsRepository
     * @param {number} id ID бронювання
     * @returns {?Booking} бронювання або null
     */
    findBookingById(id) {
      const row = db.prepare(`${BOOKING_SELECT} WHERE b.id = ?`).get(id);
      return row ? toBooking(row) : null;
    },

    /**
     * Усі бронювання користувача, новіші першими.
     * @memberof module:db/repositories/bookingsRepository~BookingsRepository
     * @param {number} userId ID власника
     * @returns {Booking[]} бронювання
     */
    listBookingsByUser(userId) {
      return db.prepare(`${BOOKING_SELECT} WHERE b.user_id = ? ORDER BY b.created_at DESC, b.id DESC`).all(userId).map(toBooking);
    },

    /**
     * Повністю скасовує бронювання. Статус і звільнення всіх місць змінюються в одній
     * транзакції (REQ-F-011, REQ-F-013). Умова status = 'ACTIVE' не дає скасувати двічі
     * (REQ-F-014).
     * @memberof module:db/repositories/bookingsRepository~BookingsRepository
     * @function cancelBooking
     * @param {{bookingId: number, cancelledAt: string}} params ID бронювання і час скасування
     * @returns {boolean} true якщо бронювання скасовано зараз, false якщо воно вже було
     *   скасоване
     */
    cancelBooking: cancelBookingTx,
  };
}

module.exports = { createBookingsRepository, SeatsTakenError };
