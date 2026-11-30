/**
 * Налаштування сервера. Значення можна перевизначити змінними середовища
 * PORT, DB_PATH, LOG_FILE, ADMIN_EMAIL і ADMIN_PASSWORD.
 * @module config
 * @property {number} port порт HTTP-сервера, за замовчуванням 8080
 * @property {string} apiBasePath префікс усіх шляхів API, /api/v1
 * @property {string} dbPath файл SQLite, за замовчуванням data/cinema.db
 * @property {string} logFilePath файл операційного логу (REQ-LOG-004), за замовчуванням
 *   logs/system/app.log
 * @property {{email: string, password: string}} admin дані єдиного адміністратора, який
 *   створюється під час первинного налаштування (SRS 2.2). Пароль за замовчуванням лише для
 *   локального запуску, у реальному розгортанні його треба задати через ADMIN_PASSWORD
 */
const path = require('path');

const root = path.resolve(__dirname, '..');

module.exports = {
  port: Number(process.env.PORT || 8080),
  apiBasePath: '/api/v1',
  dbPath: process.env.DB_PATH || path.join(root, 'data', 'cinema.db'),
  // Лог системи (REQ-LOG-004). Тести пишуть у тимчасові файли, а не сюди.
  logFilePath: process.env.LOG_FILE || path.join(root, 'logs', 'system', 'app.log'),
  // Єдиний адміністратор створюється під час первинного налаштування (SRS §2.2).
  admin: {
    email: process.env.ADMIN_EMAIL || 'admin@cinema.local',
    password: process.env.ADMIN_PASSWORD || 'ChangeMe123',
  },
};
