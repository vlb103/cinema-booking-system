/**
 * Операційний лог у файл JSON Lines, один запис на рядок (REQ-LOG-001..REQ-LOG-004).
 * Паролі, токени й інші конфіденційні дані в лог не потрапляють (REQ-LOG-003).
 * @module logging/logger
 */
const fs = require('fs');
const path = require('path');
const { STATUSES } = require('./events');
const { systemClock } = require('../clock');

// Ключі, значення яких ніколи не пишуться в лог.
const SENSITIVE_KEY = /pass|token|secret|authorization|cookie/i;
const BEARER = /Bearer\s+\S+/gi;

function maskString(value) {
  return value.replace(BEARER, 'Bearer [REDACTED]');
}

/**
 * Готує значення до запису в лог. Повертає глибоку копію, з якої вилучено ключі, схожі на
 * конфіденційні (pass, token, secret, authorization, cookie), а Bearer-токени в рядках
 * замінено на Bearer [REDACTED]. Вхідне значення не змінюється.
 * @param {*} value будь-яке значення, яке можна серіалізувати в JSON
 * @returns {*} очищена копія
 */
function sanitize(value) {
  if (typeof value === 'string') return maskString(value);
  if (Array.isArray(value)) return value.map(sanitize);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, v] of Object.entries(value)) {
      if (!SENSITIVE_KEY.test(key)) out[key] = sanitize(v);
    }
    return out;
  }
  return value;
}

/**
 * Читає всі записи логу з файлу.
 * @param {string} filePath файл логу
 * @returns {LogRecord[]} записи в порядку запису, порожній масив якщо файлу ще немає
 * @throws {SyntaxError} якщо рядок файлу не є коректним JSON
 */
function readLogFile(filePath) {
  if (!fs.existsSync(filePath)) return [];
  return fs.readFileSync(filePath, 'utf8')
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line));
}

/**
 * Логер, який повертає {@link module:logging/logger~createLogger}.
 * @namespace Logger
 * @memberof module:logging/logger
 * @inner
 */

/**
 * Створює логер, що дописує записи у файл. Папка файлу створюється одразу.
 * Запис синхронний, тому після повернення з log() запис уже у файлі (REQ-LOG-004).
 * @param {object} options налаштування
 * @param {string} options.filePath файл логу
 * @param {Clock} [options.clock=systemClock] джерело часу для поля timestamp
 * @returns {module:logging/logger~Logger} логер
 */
function createLogger({ filePath, clock = systemClock }) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });

  /**
   * Записує подію в лог. У запис потрапляють лише шість полів REQ-LOG-002, інші відкидаються.
   * entity_ids проходить через {@link module:logging/logger~sanitize}, а в reason маскуються
   * Bearer-токени. Назви полів у snake_case задає формат запису логу, тому всередині функції
   * вони мають локальні імена в camelCase.
   * @memberof module:logging/logger~Logger
   * @param {object} entry подія
   * @param {string} entry.event_type тип події з {@link module:logging/events~EVENT_TYPES}
   * @param {string} entry.status результат з {@link module:logging/events~STATUSES}
   * @param {?number} [entry.user_id=null] ID користувача, якщо його встановлено
   * @param {object} [entry.entity_ids={}] ID пов'язаних сеансу, бронювання, місць
   * @param {?string} [entry.reason=null] причина відмови чи скасування
   * @returns {LogRecord} запис у тому вигляді, як його збережено
   * @throws {TypeError} якщо event_type порожній або status не з переліку STATUSES
   */
  function log({
    event_type: eventType,
    status,
    user_id: userId = null,
    entity_ids: entityIds = {},
    reason = null,
  }) {
    if (typeof eventType !== 'string' || eventType.length === 0) {
      throw new TypeError('log: event_type обов\'язковий');
    }
    if (!Object.values(STATUSES).includes(status)) {
      throw new TypeError(`log: недопустимий status ${status}`);
    }
    const record = {
      timestamp: clock.now().toISOString(),
      event_type: eventType,
      status,
      user_id: userId == null ? null : userId,
      entity_ids: sanitize(entityIds || {}),
      reason: reason == null ? null : maskString(String(reason)),
    };
    fs.appendFileSync(filePath, `${JSON.stringify(record)}\n`, 'utf8');
    return record;
  }

  return {
    log,
    /**
     * Читає всі записи цього логу, див. {@link module:logging/logger~readLogFile}.
     * @memberof module:logging/logger~Logger
     * @function readEntries
     * @returns {LogRecord[]} записи логу
     */
    readEntries: () => readLogFile(filePath),
  };
}

module.exports = { createLogger, sanitize, readLogFile };
