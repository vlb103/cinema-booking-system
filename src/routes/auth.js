/**
 * Маршрути /auth за docs/api/openapi.yaml (registerUser, loginUser). Публічні, без токена.
 * @module routes/auth
 */
const express = require('express');
const { respond, bodyOf } = require('./helpers');

/**
 * Створює роутер реєстрації та входу.
 * @param {object} deps залежності
 * @param {module:services/authService~AuthService} deps.authService реєстрація і вхід
 * @returns {object} роутер Express
 */
function createAuthRouter({ authService }) {
  const router = express.Router();

  router.post('/register', respond(201, (req) => authService.register(bodyOf(req))));
  router.post('/login', respond(200, (req) => authService.login(bodyOf(req))));

  return router;
}

module.exports = { createAuthRouter };
