# JSDoc для src

## Що підключено

- `jsdoc` 4.0.5 як devDependency, встановлено з `--ignore-scripts`. У `package-lock.json` пакети лише додано (23), версії наявних не змінились.
- `jsdoc.json` у корені: джерело `src`, рекурсивно, результат у `docs/code`, кодування utf8, без дати в підвалі сторінок, щоб повторна генерація не давала зайвих змін.
- Скрипт `npm run docs` (`jsdoc -c jsdoc.json`). Генерує 73 файли в `docs/code`, стартова сторінка `docs/code/index.html`.

## Що задокументовано

Задокументовано всі 27 модулів `src` (тег `@module` з призначенням і посиланнями на вимоги SRS) і **83 функції**:

- 39 експортованих функцій модулів, серед них фабрики сервісів, репозиторіїв, роутерів і middleware, а також хелпери `validation`, `sessionRules`, `routes/helpers`, `sql`;
- 44 публічні методи об'єктів, які повертають фабрики (методи сервісів, репозиторіїв, логера і middleware).

Окремо описано 2 класи помилок (`ApiError`, `SeatsTakenError`), 3 константи (`systemClock`, `EVENT_TYPES`, `STATUSES`) і 11 спільних типів.

| Модуль | Функцій | Що описано |
| --- | ---: | --- |
| `app` | 1 | `createApp` |
| `clock` | 1 | `isoNow`, константа `systemClock` |
| `config` | 0 | властивості налаштувань і змінні середовища |
| `errors` | 0 | клас `ApiError` |
| `server` | 0 | точка входу, нічого не експортує |
| `db/connection` | 1 | `openDatabase` |
| `db/repositories/sql` | 2 | `immediateTransaction`, `updateColumns` |
| `db/repositories/filmsRepository` | 6 | `toFilm`, фабрика і 4 методи |
| `db/repositories/hallsRepository` | 5 | `toHall`, фабрика і 3 методи |
| `db/repositories/sessionsRepository` | 7 | `toSession`, фабрика і 5 методів |
| `db/repositories/usersRepository` | 7 | фабрика і 6 методів |
| `db/repositories/bookingsRepository` | 6 | фабрика і 5 методів, клас `SeatsTakenError` |
| `logging/events` | 0 | переліки `EVENT_TYPES`, `STATUSES` |
| `logging/logger` | 5 | `sanitize`, `readLogFile`, `createLogger`, методи `log`, `readEntries` |
| `middleware/auth` | 3 | фабрика, `requireAuth`, `requireRole` |
| `middleware/errorHandler` | 1 | `createErrorHandler` |
| `routes/admin`, `auth`, `bookings`, `sessions` | 4 | по одній фабриці роутера |
| `routes/helpers` | 3 | `parseId`, `respond`, `bodyOf` |
| `services/adminService` | 9 | фабрика і 8 методів |
| `services/authService` | 5 | фабрика і 4 методи |
| `services/bookingService` | 4 | фабрика і 3 методи |
| `services/catalogService` | 3 | фабрика і 2 методи |
| `services/sessionRules` | 2 | `hasStarted`, `isBookable` |
| `services/validation` | 8 | усі 8 перевірок |
| **Разом** | **83** | |

Для методів сервісів описано, які помилки вони кидають: HTTP-статус і код з `openapi.yaml` (наприклад `409 SEATS_TAKEN`, `409 CANCELLATION_DEADLINE_PASSED`). Також описано важливі обмеження: атомарність бронювання, «все або нічого», дедлайн скасування в момент початку сеансу, ідемпотентність повторного скасування, блокування зміни сеансу з активними бронюваннями, каскадне скасування.

Дрібні внутрішні хелпери (`filmFieldErrors`, `seatErrors`, `hashPassword`, `maskString`, `audit`, `deny` тощо) окремим JSDoc не описувались. Вони не експортуються і мають короткі однорядкові коментарі там, де це потрібно.

## Спільні типи

Додано файл `src/types.js`. У ньому немає коду і його ніхто не підключає, він лише описує 11 типів через `@typedef`: `Film`, `Hall`, `Session`, `Seat`, `SeatWithStatus`, `Booking`, `User`, `PublicUser`, `LogRecord`, `Clock`, `Database`. Назви збігаються з глосарієм SRS і схемами `openapi.yaml`, тому в описах параметрів можна писати `{Film}` замість повного опису об'єкта, а в HTML ці типи стають посиланнями.

Методи, які повертають фабрики, описані через `@namespace` (`AdminService`, `BookingsRepository`, `Logger` …) з `@memberof`. Так кожен сервіс і репозиторій має в HTML окрему сторінку зі своїми методами.

## Використані теги

| Тег | Скільки разів | Для чого |
| --- | ---: | --- |
| `@param` | 151 | параметри, зокрема поля об'єктів (`deps.db`, `entry.event_type`) і значення за замовчуванням |
| `@returns` | 83 | що повертає функція |
| `@memberof` | 55 | прив'язка методу до сервісу чи репозиторію |
| `@property` | 52 | поля типів і налаштувань `config` |
| `@throws` | 33 | помилки зі статусом і кодом |
| `@link` | 28 | посилання між модулями і на типи |
| `@module` | 27 | опис модуля |
| `@typedef` | 11 | спільні типи |
| `@namespace`, `@inner` | 11 | набір методів, які повертає фабрика |
| `@function` | 6 | методи, оголошені як властивість зі значенням-функцією (`cancelBooking: cancelBookingTx`) |
| `@enum`, `@readonly` | 2 | `EVENT_TYPES`, `STATUSES` |
| `@extends` | 2 | класи помилок |
| `@type` | 1 | `systemClock` |

## Перевірка

- Код не змінювався. AST кожного файлу `src` без коментарів збігається з версією до документування (порівняння через `espree`, парсер ESLint).
- У згенерованому HTML усі `{@link}` розв'язуються, неіснуючих посилань немає.
- `npm run lint` без зауважень, `npm test` 325 з 325, `npm run docs` завершується без помилок.

## Зауваження

- Папка `docs/code` не додана в `.gitignore`. Це згенерований результат, тож треба вирішити, чи комітити його, чи ігнорувати й генерувати локально.
- Тип `ApiError` у `@throws` показується в HTML як текст, а не посилання, бо клас лежить у модулі `errors`. У коді так читається простіше, ніж повне `module:errors~ApiError`.
- Перед JSDoc у `src/app.js` був коментар з типом `import('better-sqlite3').Database`. jsdoc такого синтаксису не розуміє, тому його замінено типом `Database` з `src/types.js`.
