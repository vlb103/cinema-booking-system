# Звірка назв у коді з термінами SRS

Звірено імена в `src` (сутності, сервіси, репозиторії, модулі, ключові змінні) з глосарієм `spec/srs.md` розділ 1.3 і термінами розділів 2, 4, 6, 7.

Правило: внутрішні назви, які не відповідають терміну або не називають сутність, перейменовано. Шляхи API, поля запитів і відповідей, коди помилок, назви подій логу і колонки БД не змінювались, бо вони зафіксовані в `docs/api/openapi.yaml`, тестах і SQL фікстурах тестів. Такі розбіжності лише записано.

## Глосарій (розділ 1.3)

| Термін SRS | Назва в коді | Відповідає | Що зроблено |
| --- | --- | --- | --- |
| Фільм (назва, тривалість, опис) | `film`, `filmsRepository`, `toFilm`, поля `title`, `durationMinutes`, `description` | так | нічого |
| Зал (назва, місткість, схема місць) | `hall`, `hallsRepository`, `toHall`, поля `name`, `capacity`, `rowsCount`, `seatsPerRow` | так | нічого |
| Сеанс (показ фільму в залі, час початку) | `session`, `sessionsRepository`, `toSession`, `startTime`, `sessionRules.js` | так, з приміткою | нічого. Англійське `session` задане API (`/sessions`, `sessionId`, схема `Session`). У SRS є також «сесійний токен» (REQ-F-001), але в коді автентифікація названа лише `token` або `accessToken`, тому слово `session` означає тільки сеанс і плутанини немає |
| Місце (пара ряд і номер) | `seat`, поля `row`, `number`, колонки `seat_row`, `seat_number` | так | нічого |
| Бронювання (від 1 до 6 місць на сеанс) | `booking`, `bookingsRepository`, `bookingService`, `MIN_SEATS = 1`, `MAX_SEATS = 6` | так | нічого |
| Атомарність («все або нічого») | `createBookingAtomic`, `immediateTransaction` | так | у сервісі бронювання `insertBooking` перейменовано на `saveBookingAtomically`. Слово `insert` це термін БД, а SRS говорить про атомарне створення (REQ-F-008). Стара назва ще й збігалась з хелпером тестів `insertBooking`, який пише в БД напряму |
| Hold / Таймаут | немає | так | у версії 1 не застосовується (SRS §2.4), коду немає |
| RBAC, ролі Користувач і Адміністратор | `requireAuth`, `requireRole`, ролі `USER`, `ADMIN` | так | нічого. Значення ролей задані API |
| SRS, TDD, BDD | `TDD_STAGE`, `scripts/test-stage.js`, `tests/reporters` | так | нічого, у `src` цих термінів немає |

## Інші терміни SRS

| Термін SRS | Назва в коді | Відповідає | Що зроблено |
| --- | --- | --- | --- |
| Схема залу з актуальним станом зайнятості місць (REQ-F-002) | `getSeatMap`, раніше `buildSeatGrid` | ні | `buildSeatGrid` перейменовано на `buildSeatOccupancy` у `catalogService.js`. Функція будує стан зайнятості кожного місця, а слово «grid» у SRS і API не вживається |
| Зайняте місце | `listTakenSeats`, `SeatsTakenError`, раніше `findTaken` | частково | `findTaken` перейменовано на `findTakenSeats` у `bookingsRepository.js`, як і сусідні `listTakenSeats` і `SeatsTakenError` |
| Створення і скасування бронювання в одній транзакції (REQ-F-008, REQ-F-011) | раніше `insertAtomic`, `cancelTx` | частково | перейменовано на `createBookingTx` і `cancelBookingTx`, щоб у назві була сутність |
| Обліковий запис користувача (§2.2, REQ-F-004) | `createAccount`, `usersRepository`, раніше `findByEmail`, `findById` | частково | перейменовано на `findUserByEmail` і `findUserById`, як в інших репозиторіях (`findFilmById`, `findHallById`, `findSessionById`, `findBookingById`, `findUserByTokenHash`) |
| Внутрішній ID користувача (REQ-F-004) | `userId`, `user.id` | так | нічого |
| Власні бронювання (REQ-F-005) | `listMyBookings`, `findOwnBooking` | так | нічого |
| Скасування бронювання і часовий дедлайн (REQ-F-011, REQ-F-012) | `cancelBooking`, `hasStarted` | так | нічого |
| Каскадне скасування сеансу з причиною (REQ-F-018, REQ-F-019) | `cancelSession`, `cancelSessionCascade`, `cancellationReason`, `reason` | так | нічого |
| Активні бронювання сеансу (REQ-F-016, REQ-F-017) | `updateSessionIfNoActiveBookings`, `countActiveBookings` | так | нічого |
| Сеанс зі своїми фільмом і залом при створенні або зміні | раніше `checkRefs` | ні | перейменовано на `requireFilmAndHall` в `adminService.js`. «refs» не термін SRS, а функція перевіряє, що фільм і зал існують. Назва зроблена за зразком сусідньої `requireActiveSession` |
| Час початку сеансу | раніше `normalize` | ні | перейменовано на `normalizeStartTime`. Функція лише переводить `startTime` в UTC, а загальна назва цього не казала |
| Каталог фільмів і сеансів (§4.1), афіша | `catalogService`, `listSessions`, `listUpcomingActiveSessions` | так | нічого |
| Адміністративний розділ (REQ-F-006) | `adminService`, `routes/admin.js` | так | нічого |
| Первинне налаштування адміністратора (§2.2) | `ensureInitialAdmin` | так | нічого |
| Операційний лог і журнал аудиту (§6) | `logger`, `log`, `readEntries`, `audit` | так | нічого |
| Заборона конфіденційних даних у лозі (REQ-LOG-003) | `sanitize`, `maskString`, `SENSITIVE_KEY` | так | нічого |
| Токен доступу (REQ-LOG-003) | `accessToken`, `hashToken`, `auth_tokens` | так | нічого |
| Поля запису логу (REQ-LOG-002) | `timestamp`, `event_type`, `status`, `user_id`, `entity_ids`, `reason` | так | нічого. Формат snake_case задає SRS |
| Статуси операції (REQ-LOG-002) | `SUCCESS`, `REJECTED`, `ERROR` | так | нічого |
| Статус «Скасовано» сеансу і бронювання | `CANCELLED`, `ACTIVE` | так | нічого |

## Розбіжності, які не змінювались

| Де | Назва | Розбіжність | Чому не змінено |
| --- | --- | --- | --- |
| Подія логу | `USER_LOGIN` | інші події в минулому часі (`USER_REGISTERED`, `BOOKING_CREATED`), логічно було б `USER_LOGGED_IN` | назва події зафіксована в тестах логування |
| Подія логу | `SESSIONS_LISTED`, `ACCESS_DENIED`, `SYSTEM_ERROR`, `ADMIN_INITIALIZED` | у прикладі SRS REQ-LOG-002 є лише події бронювань і сеансів, ці додані на етапі реалізації | назви подій логу за умовою не змінюються. Перші три перевіряють тести, `ADMIN_INITIALIZED` уже пишеться в лог існуючих розгортань |
| Код помилки | `SESSION_NOT_AVAILABLE` | SRS не має терміну «недоступний сеанс», мається на увазі скасований або вже розпочатий | код зафіксовано в `openapi.yaml` |
| Поле відповіді | `cancelledBookingsCount` у відповіді скасування сеансу | у SRS термін «каскадне скасування», в API лише кількість | поле задане `openapi.yaml` |
| Поле відповіді | `sessionStatus` у схемі залу | у SRS «стан зайнятості місць» стосується місць, а статус сеансу окремо | поле задане `openapi.yaml` |
| Колонки БД | `seat_row`, `seat_number`, `active` у `booking_seats` | у SRS «ряд» і «номер місця», відповідає | тести пишуть у ці колонки напряму SQL запитами |

## Що ще помічено

- `usersRepository.findUserById` ніде не використовується. Його не видалено, бо завдання стосувалось назв.

## Перевірка

- Перейменовано 9 внутрішніх назв у 6 файлах `src`. Експортовані функції, які імпортують тести (`createApp`, `openDatabase`, `createLogger`, `readLogFile`), не змінювались.
- `npm run lint` і `npm test` проходять, 325 тестів з 325.
