/**
 * Точка входу (npm start). Відкриває файлову БД з {@link module:config} і запускає HTTP-сервер.
 * Модуль нічого не експортує.
 * @module server
 */
const config = require('./config');
const { openDatabase } = require('./db/connection');
const { createApp } = require('./app');

const db = openDatabase(config.dbPath);
const app = createApp({ db });

app.listen(config.port, () => {
  // Повідомлення про запуск у консоль є навмисним виводом точки входу.
  // eslint-disable-next-line no-console
  console.log(`Cinema Booking System API: http://localhost:${config.port}${config.apiBasePath}`);
});
