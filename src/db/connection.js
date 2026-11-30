/**
 * Відкриття SQLite (better-sqlite3) і застосування схеми src/db/schema.sql.
 * @module db/connection
 */
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

/**
 * Відкриває БД і створює таблиці, яких ще немає. Схема застосовується з IF NOT EXISTS,
 * тому повторне відкриття наявного файлу дані не змінює (REQ-NF-002).
 * Для файлової БД вмикається WAL і очікування блокування до 5 секунд.
 * @param {string} dbPath шлях до файлу БД або ':memory:' для БД у пам'яті (тести)
 * @returns {Database} відкрите з'єднання
 * @throws {Error} якщо файл не вдалося відкрити або схема не застосувалась
 */
function openDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  // Кілька з'єднань до одного файлу чекають на блокування замість помилки SQLITE_BUSY (REQ-NF-006).
  db.pragma('busy_timeout = 5000');
  db.exec(fs.readFileSync(SCHEMA_PATH, 'utf8'));
  return db;
}

module.exports = { openDatabase };
