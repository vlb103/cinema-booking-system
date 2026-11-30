/**
 * Маршрути /sessions за docs/api/openapi.yaml (listSessions, getSessionSeatMap).
 * Публічні, без токена (REQ-F-001).
 * @module routes/sessions
 */
const express = require('express');
const { parseId, respond } = require('./helpers');

/**
 * Створює роутер публічної афіші та схеми залу.
 * @param {object} deps залежності
 * @param {module:services/catalogService~CatalogService} deps.catalogService афіша і схема залу
 * @returns {object} роутер Express
 */
function createSessionsRouter({ catalogService }) {
  const router = express.Router();

  router.get('/', respond(200, (req) => catalogService.listSessions(req.query)));
  router.get('/:sessionId/seats', respond(200, (req) => catalogService.getSeatMap(parseId(req.params.sessionId))));

  return router;
}

module.exports = { createSessionsRouter };
