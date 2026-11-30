/**
 * Складання Express-застосунку з репозиторіїв, сервісів, middleware і маршрутів.
 * Залежності передаються ззовні, щоб тести могли підставити БД у пам'яті,
 * фіктивний годинник і тимчасовий файл логу.
 * @module app
 */
const express = require('express');
const config = require('./config');
const { systemClock } = require('./clock');
const { createLogger } = require('./logging/logger');
const { createUsersRepository } = require('./db/repositories/usersRepository');
const { createFilmsRepository } = require('./db/repositories/filmsRepository');
const { createHallsRepository } = require('./db/repositories/hallsRepository');
const { createSessionsRepository } = require('./db/repositories/sessionsRepository');
const { createBookingsRepository } = require('./db/repositories/bookingsRepository');
const { createAuthService } = require('./services/authService');
const { createCatalogService } = require('./services/catalogService');
const { createAdminService } = require('./services/adminService');
const { createBookingService } = require('./services/bookingService');
const { createAuthMiddleware } = require('./middleware/auth');
const { createErrorHandler } = require('./middleware/errorHandler');
const { createAuthRouter } = require('./routes/auth');
const { createSessionsRouter } = require('./routes/sessions');
const { createBookingsRouter } = require('./routes/bookings');
const { createAdminRouter } = require('./routes/admin');

/**
 * Створює застосунок з API за префіксом {@link module:config} apiBasePath (/api/v1).
 * Під час створення гарантує наявність єдиного адміністратора (SRS 2.2), тому на порожній БД
 * перший виклик додає обліковий запис ADMIN.
 * @param {object} [deps] залежності
 * @param {Database} deps.db відкрита БД зі схемою, див. {@link module:db/connection~openDatabase}
 * @param {Clock} [deps.clock=systemClock] джерело поточного часу
 * @param {string} [deps.logFilePath=config.logFilePath] файл операційного логу
 * @param {{email: string, password: string}} [deps.admin=config.admin] дані початкового
 *   адміністратора
 * @returns {object} Express-застосунок, готовий до app.listen або supertest
 */
function createApp({
  db, clock = systemClock, logFilePath = config.logFilePath, admin = config.admin,
} = {}) {
  const logger = createLogger({ filePath: logFilePath, clock });

  const usersRepository = createUsersRepository(db);
  const filmsRepository = createFilmsRepository(db);
  const hallsRepository = createHallsRepository(db);
  const sessionsRepository = createSessionsRepository(db);
  const bookingsRepository = createBookingsRepository(db);

  const authService = createAuthService({ usersRepository, logger, clock });
  const catalogService = createCatalogService({
    sessionsRepository, hallsRepository, bookingsRepository, logger, clock,
  });
  const adminService = createAdminService({
    filmsRepository, hallsRepository, sessionsRepository, logger, clock,
  });
  const bookingService = createBookingService({
    bookingsRepository, sessionsRepository, hallsRepository, logger, clock,
  });
  const auth = createAuthMiddleware({ authService, logger });

  authService.ensureInitialAdmin(admin);

  const app = express();
  app.use(express.json());

  const deps = {
    authService, catalogService, adminService, bookingService, auth,
  };
  const api = express.Router();
  api.use('/auth', createAuthRouter(deps));
  api.use('/sessions', createSessionsRouter(deps));
  api.use('/bookings', createBookingsRouter(deps));
  api.use('/admin', createAdminRouter(deps));
  app.use(config.apiBasePath, api);

  app.use(createErrorHandler({ logger }));
  return app;
}

module.exports = { createApp };
