/**
 * Доступ до таблиць users і auth_tokens. Пароль і токен зберігаються лише як геші.
 * @module db/repositories/usersRepository
 */

function toUser(row) {
  return row ? {
    id: row.id, email: row.email, role: row.role, passwordHash: row.password_hash,
  } : null;
}

/**
 * Методи репозиторію облікових записів, які повертає
 * {@link module:db/repositories/usersRepository~createUsersRepository}.
 * @namespace UsersRepository
 * @memberof module:db/repositories/usersRepository
 * @inner
 */

/**
 * Створює репозиторій облікових записів.
 * @param {Database} db з'єднання
 * @returns {module:db/repositories/usersRepository~UsersRepository} репозиторій
 */
function createUsersRepository(db) {
  return {
    /**
     * Додає обліковий запис.
     * @memberof module:db/repositories/usersRepository~UsersRepository
     * @param {{email: string, passwordHash: string, role: string, createdAt: string}} user
     *   поля запису, пароль уже загешований
     * @returns {number} ID нового запису (REQ-F-004)
     * @throws {Error} SQLITE_CONSTRAINT_UNIQUE якщо email уже зайнятий
     */
    createUser({
      email, passwordHash, role, createdAt,
    }) {
      const info = db.prepare('INSERT INTO users (email, password_hash, role, created_at) VALUES (?, ?, ?, ?)')
        .run(email, passwordHash, role, createdAt);
      return Number(info.lastInsertRowid);
    },

    /**
     * Знаходить обліковий запис за email з точним збігом.
     * @memberof module:db/repositories/usersRepository~UsersRepository
     * @param {string} email email
     * @returns {?User} запис або null
     */
    findUserByEmail(email) {
      return toUser(db.prepare('SELECT * FROM users WHERE email = ?').get(email));
    },

    /**
     * Знаходить обліковий запис за ID. Зараз ніде не використовується.
     * @memberof module:db/repositories/usersRepository~UsersRepository
     * @param {number} id ID
     * @returns {?User} запис або null
     */
    findUserById(id) {
      return toUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
    },

    /**
     * Кількість облікових записів з роллю ADMIN.
     * @memberof module:db/repositories/usersRepository~UsersRepository
     * @returns {number} кількість адміністраторів
     */
    countAdmins() {
      return db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'ADMIN'").get().n;
    },

    /**
     * Зберігає геш виданого токена доступу.
     * @memberof module:db/repositories/usersRepository~UsersRepository
     * @param {{tokenHash: string, userId: number, createdAt: string}} token геш токена,
     *   власник і час видачі
     * @returns {void}
     */
    saveToken({ tokenHash, userId, createdAt }) {
      db.prepare('INSERT INTO auth_tokens (token_hash, user_id, created_at) VALUES (?, ?, ?)')
        .run(tokenHash, userId, createdAt);
    },

    /**
     * Знаходить власника токена за гешем.
     * @memberof module:db/repositories/usersRepository~UsersRepository
     * @param {string} tokenHash геш SHA-256 токена
     * @returns {?User} власник або null
     */
    findUserByTokenHash(tokenHash) {
      return toUser(db.prepare(
        'SELECT u.* FROM auth_tokens t JOIN users u ON u.id = t.user_id WHERE t.token_hash = ?',
      ).get(tokenHash));
    },
  };
}

module.exports = { createUsersRepository };
