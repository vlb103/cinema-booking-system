/**
 * Спільні типи даних для JSDoc. Файл не містить коду і ніде не підключається, він лише описує
 * сутності з глосарію SRS (розділ 1.3) у тому вигляді, в якому їх повертають репозиторії
 * і сервіси. Поля відповідей API збігаються зі схемами docs/api/openapi.yaml.
 */

/**
 * З'єднання з SQLite з бібліотеки better-sqlite3. Створюється в {@link module:db/connection}.
 * @typedef {object} Database
 */

/**
 * Джерело поточного часу. У робочому режимі це {@link module:clock~systemClock},
 * у тестах підставляється фіктивний годинник.
 * @typedef {object} Clock
 * @property {function(): Date} now повертає поточний момент часу
 */

/**
 * Місце в залі, яке ідентифікується парою ряд і номер (SRS 1.3).
 * @typedef {object} Seat
 * @property {number} row номер ряду, від 1
 * @property {number} number номер місця в ряду, від 1
 */

/**
 * Місце на схемі залу разом зі станом зайнятості (REQ-F-002).
 * @typedef {object} SeatWithStatus
 * @property {number} row номер ряду
 * @property {number} number номер місця в ряду
 * @property {('FREE'|'TAKEN')} status FREE якщо місце вільне, TAKEN якщо на нього є активне
 *   бронювання
 */

/**
 * Фільм (SRS 1.3).
 * @typedef {object} Film
 * @property {number} id ID фільму
 * @property {string} title назва
 * @property {number} durationMinutes тривалість у хвилинах
 * @property {string} [description] опис, відсутній якщо не заданий
 */

/**
 * Зал з прямокутною схемою місць (SRS 1.3, ADD-07).
 * @typedef {object} Hall
 * @property {number} id ID залу
 * @property {string} name назва
 * @property {number} rowsCount кількість рядів
 * @property {number} seatsPerRow кількість місць у ряду
 * @property {number} capacity місткість, rowsCount * seatsPerRow, рахує сервер
 */

/**
 * Сеанс, тобто показ фільму в залі з точним часом початку (SRS 1.3).
 * @typedef {object} Session
 * @property {number} id ID сеансу
 * @property {number} filmId ID фільму
 * @property {number} hallId ID залу
 * @property {string} startTime час початку, ISO-8601 UTC
 * @property {('ACTIVE'|'CANCELLED')} status стан сеансу
 * @property {?string} cancellationReason причина скасування від адміністратора або null
 */

/**
 * Бронювання від 1 до 6 місць на один сеанс (SRS 1.3).
 * @typedef {object} Booking
 * @property {number} id ID бронювання
 * @property {number} userId ID власника
 * @property {('ACTIVE'|'CANCELLED')} status стан бронювання
 * @property {Seat[]} seats заброньовані місця, впорядковані за рядом і номером
 * @property {object} session короткі дані сеансу для кабінету клієнта
 * @property {number} session.id ID сеансу
 * @property {string} session.startTime час початку сеансу
 * @property {('ACTIVE'|'CANCELLED')} session.status стан сеансу
 * @property {string} session.filmTitle назва фільму
 * @property {string} session.hallName назва залу
 * @property {string} createdAt час створення
 * @property {?string} cancelledAt час скасування або null
 * @property {?string} cancellationReason причина скасування сеансу (REQ-F-020) або null
 */

/**
 * Обліковий запис у тому вигляді, як його повертає репозиторій. Містить геш пароля,
 * тому назовні не віддається.
 * @typedef {object} User
 * @property {number} id внутрішній ID (REQ-F-004)
 * @property {string} email email
 * @property {('USER'|'ADMIN')} role роль
 * @property {string} passwordHash геш пароля у форматі scrypt$сіль$геш
 */

/**
 * Обліковий запис без конфіденційних полів. Саме він потрапляє у відповіді API і в req.user.
 * @typedef {object} PublicUser
 * @property {number} id внутрішній ID
 * @property {string} email email
 * @property {('USER'|'ADMIN')} role роль
 */

/**
 * Запис операційного логу з шести полів REQ-LOG-002.
 * @typedef {object} LogRecord
 * @property {string} timestamp час події, ISO-8601 UTC
 * @property {string} event_type тип події з {@link module:logging/events~EVENT_TYPES}
 * @property {('SUCCESS'|'REJECTED'|'ERROR')} status результат операції
 * @property {?number} user_id ID користувача або null, якщо його не встановлено
 * @property {object} entity_ids ID пов'язаних об'єктів без конфіденційних ключів
 * @property {?string} reason причина відмови чи скасування або null
 */
