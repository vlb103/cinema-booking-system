/**
 * Спільні помічники для репозиторіїв.
 * @module db/repositories/sql
 */

/**
 * Обгортає функцію в транзакцію з блокуванням на запис від самого початку (BEGIN IMMEDIATE).
 * Між перевіркою і записом інше з'єднання не може змінити ті самі дані (REQ-F-008, REQ-NF-006).
 * Якщо fn кидає виняток, транзакція повністю відкочується (REQ-NF-001), а виняток іде далі.
 * @param {Database} db з'єднання
 * @param {function} fn синхронна функція з усіма запитами транзакції
 * @returns {function} функція з тими самими параметрами, що й fn, яка повертає її результат
 */
function immediateTransaction(db, fn) {
  const tx = db.transaction(fn);
  return (...args) => tx.immediate(...args);
}

/**
 * Частково оновлює рядок, змінюються лише передані поля (ADD-13). Назви таблиці і колонок
 * беруться лише з коду, а значення передаються параметрами, тому SQL-ін'єкція неможлива.
 * @param {Database} db з'єднання
 * @param {string} table таблиця
 * @param {Object<string, string>} columns відповідність полів API колонкам таблиці, поля поза
 *   цим переліком ігноруються
 * @param {number} id ID рядка
 * @param {object} fields нові значення полів
 * @returns {void}
 */
function updateColumns(db, table, columns, id, fields) {
  const keys = Object.keys(fields).filter((k) => columns[k]);
  if (!keys.length) return;
  const sets = keys.map((k) => `${columns[k]} = ?`).join(', ');
  db.prepare(`UPDATE ${table} SET ${sets} WHERE id = ?`).run(...keys.map((k) => fields[k]), id);
}

module.exports = { immediateTransaction, updateColumns };
