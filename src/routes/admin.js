/**
 * Маршрути адміністратора /admin за docs/api/openapi.yaml (adminListFilms, adminCreateFilm,
 * adminUpdateFilm, adminListHalls, adminCreateHall, adminCreateSession, adminUpdateSession,
 * adminCancelSession). Доступні лише ролі ADMIN (REQ-F-006, REQ-NF-003).
 * @module routes/admin
 */
const express = require('express');
const { parseId, respond, bodyOf } = require('./helpers');

/**
 * Створює роутер адміністратора. Усі маршрути вимагають токен і роль ADMIN.
 * @param {object} deps залежності
 * @param {module:middleware/auth~AuthMiddleware} deps.auth перевірка доступу
 * @param {module:services/adminService~AdminService} deps.adminService керування довідниками
 * @returns {object} роутер Express
 */
function createAdminRouter({ auth, adminService }) {
  const router = express.Router();
  router.use(auth.requireAuth, auth.requireRole('ADMIN'));

  router.get('/films', respond(200, () => adminService.listFilms()));
  router.post('/films', respond(201, (req) => adminService.createFilm(req.user, bodyOf(req))));
  router.patch('/films/:filmId', respond(200, (req) => adminService.updateFilm(req.user, parseId(req.params.filmId), bodyOf(req))));

  router.get('/halls', respond(200, () => adminService.listHalls()));
  router.post('/halls', respond(201, (req) => adminService.createHall(req.user, bodyOf(req))));

  router.post('/sessions', respond(201, (req) => adminService.createSession(req.user, bodyOf(req))));
  router.patch('/sessions/:sessionId', respond(200, (req) => adminService.updateSession(req.user, parseId(req.params.sessionId), bodyOf(req))));
  router.post('/sessions/:sessionId/cancel', respond(200, (req) => adminService.cancelSession(req.user, parseId(req.params.sessionId), bodyOf(req))));

  return router;
}

module.exports = { createAdminRouter };
