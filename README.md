# Cinema Booking System

REST API для перегляду афіші кінотеатру, бронювання місць зареєстрованими користувачами і керування фільмами, залами та сеансами адміністратором. Окремого вебінтерфейсу у версії 1 немає, система працює через API.

Стек: Node.js, Express 5, SQLite (better-sqlite3), Jest 30, supertest, jest-openapi.

## Що потрібно встановити

- **Node.js 22 або новіший** разом з npm. Перевірено на Node 26.
- Git, щоб склонувати репозиторій.

Окремо ставити SQLite чи Docker не треба. БД зберігається у файлі, а готовий бінарник SQLite для Windows, Linux і macOS (x64, arm64) уже лежить у пакеті `better-sqlite3`.

## Встановлення залежностей

```bash
npm ci --ignore-scripts
```

Прапорець `--ignore-scripts` обов'язковий. Без нього npm запускає install-скрипт `better-sqlite3`, який намагається зібрати модуль з C++ через node-gyp. На нових версіях Node збірка не проходить, а з прапорцем пакет бере готовий бінарник з `node_modules/better-sqlite3/prebuilds`.

У PowerShell на Windows запускайте `npm.cmd` і `npx.cmd` замість `npm` і `npx`, якщо політика виконання блокує `npm.ps1`:

```powershell
npm.cmd ci --ignore-scripts
```

## Запуск сервера

```bash
npm start
```

Сервер слухає `http://localhost:8080`, усі шляхи API починаються з `/api/v1`. Після запуску в консолі з'являється рядок

```
Cinema Booking System API: http://localhost:8080/api/v1
```

Перевірити, що сервер працює, можна запитом до публічної афіші:

```bash
curl http://localhost:8080/api/v1/sessions
```

Під час першого запуску на порожній БД автоматично створюється єдиний обліковий запис адміністратора з `ADMIN_EMAIL` і `ADMIN_PASSWORD`. Під час наступних запусків він не створюється повторно.

## Змінні середовища

Усі змінні необов'язкові, значення за замовчуванням задано в `src/config.js`.

| Змінна | За замовчуванням | Що означає |
| --- | --- | --- |
| `PORT` | `8080` | порт HTTP-сервера |
| `DB_PATH` | `data/cinema.db` | файл SQLite. Папка створюється автоматично. Таблиці створюються під час старту, наявні дані не змінюються |
| `LOG_FILE` | `logs/system/app.log` | файл операційного логу у форматі JSON Lines, один запис на рядок. Паролі й токени в лог не пишуться |
| `ADMIN_EMAIL` | `admin@cinema.local` | email адміністратора, який створюється на порожній БД |
| `ADMIN_PASSWORD` | `ChangeMe123` | пароль цього адміністратора. Значення за замовчуванням підходить лише для локального запуску |
| `TDD_STAGE` | `run` | позначка стадії TDD у звіті прогону тестів. Зазвичай її ставлять скрипти `test:red`, `test:green`, `test:refactor` |

Приклад запуску на іншому порту з окремою БД.

Bash:

```bash
PORT=3000 DB_PATH=./data/dev.db LOG_FILE=./logs/system/dev.log npm start
```

PowerShell:

```powershell
$env:PORT = '3000'; $env:DB_PATH = './data/dev.db'; npm.cmd start
```

Папки `data/` і `logs/system/` додані в `.gitignore`.

## Тести

```bash
npm test
```

Запускає всі тести Jest з папки `tests` (unit та інтеграційні через supertest на БД у пам'яті). Відповіді API перевіряються на відповідність `docs/api/openapi.yaml` через jest-openapi. Сервер для тестів запускати не треба.

Один файл тестів:

```bash
npm test -- tests/integration/session-filters.test.js
```

Після кожного прогону звіт зберігається в `logs/test-runs/` у двох файлах, `<час>_<стадія>.json` і `.md`. У звіті є кількість тестів, успішні й упалі кейси і покриття вимог SRS.

Прогін з позначкою стадії TDD у звіті:

```bash
npm run test:red
npm run test:green
npm run test:refactor
```

## Лінтер

Код перевіряється ESLint за Airbnb JavaScript Style Guide (`eslint-config-airbnb-base`), конфіг у `.eslintrc.json`.

```bash
npm run lint
npm run lint:fix
```

`lint` перевіряє `src`, `tests` і `scripts`. `lint:fix` виправляє те, що можна виправити автоматично.

## Документація

| Що | Де | Як оновити |
| --- | --- | --- |
| Специфікація вимог (SRS) | `spec/srs.md` (копія `docs/srs.md`) | вручну |
| Контракт API (OpenAPI 3.0) | `docs/api/openapi.yaml` | вручну |
| HTML довідник API | `docs/api/index.html` | `npm run docs:api` |
| HTML документація коду (JSDoc) | `docs/code/index.html` | `npm run docs` |
| Посібник користувача | `docs/user-guide.md` | вручну |
| План і ризики | `docs/plan/` | вручну |
| Рішення та журнали перевірок | `logs/*.md` | вручну |

```bash
npm run docs
npm run docs:api
```

`docs` генерує документацію коду з JSDoc-коментарів у `src` за налаштуваннями `jsdoc.json`. `docs:api` збирає довідник API з `openapi.yaml` через `npx @redocly/cli@1.25.0 build-docs`. Перший запуск `docs:api` завантажує Redocly CLI, тому потрібен інтернет. Обидва HTML відкриваються в браузері як звичайні файли, сервер не потрібен.

## Структура проєкту

```
src/
  server.js          точка входу (npm start)
  app.js             складання Express-застосунку
  config.js          налаштування і змінні середовища
  routes/            маршрути API за openapi.yaml
  middleware/        перевірка токена і ролі, обробник помилок
  services/          бізнес-правила бронювання, афіші, адміністрування
  db/                підключення SQLite, schema.sql, репозиторії
  logging/           операційний лог і типи подій
tests/
  unit/              тести логера, репортера і тестової інфраструктури
  integration/       тести API через supertest
  helpers/           тестовий контекст, фікстури, фіктивний годинник
  reporters/         репортер Jest, який пише звіти в logs/test-runs
scripts/
  test-stage.js      запуск тестів з позначкою стадії TDD
docs/                документація
spec/                SRS і доповнення до вимог
logs/                рішення і журнали, звіти прогонів тестів
```
