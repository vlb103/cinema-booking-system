// Точка входу: запуск сервера з файловою БД.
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
