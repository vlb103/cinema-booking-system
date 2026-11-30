/**
 * Маршрути /bookings за docs/api/openapi.yaml (createBooking, listMyBookings, cancelBooking).
 * Доступні лише ролі USER (ADD-10).
 * @module routes/bookings
 */
const express = require('express');
const { parseId, respond, bodyOf } = require('./helpers');

/**
 * Створює роутер бронювань клієнта. Усі маршрути вимагають токен і роль USER.
 * @param {object} deps залежності
 * @param {module:middleware/auth~AuthMiddleware} deps.auth перевірка доступу
 * @param {module:services/bookingService~BookingService} deps.bookingService бронювання
 * @returns {object} роутер Express
 */
function createBookingsRouter({ auth, bookingService }) {
  const router = express.Router();
  router.use(auth.requireAuth, auth.requireRole('USER'));

  router.post('/', respond(201, (req) => bookingService.createBooking(req.user, bodyOf(req))));
  router.get('/', respond(200, (req) => bookingService.listMyBookings(req.user)));
  // Тіло запиту ігнорується, скасування лише повне (REQ-F-011).
  router.post('/:bookingId/cancel', respond(200, (req) => bookingService.cancelBooking(req.user, parseId(req.params.bookingId))));

  return router;
}

module.exports = { createBookingsRouter };
