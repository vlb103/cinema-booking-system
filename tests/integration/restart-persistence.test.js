// Перезапуск застосунку на тих самих файлах БД і логу.
// Джерела: SRS REQ-NF-002 (персистентність сховища), REQ-LOG-004 (персистентність логу),
// REQ-F-013, REQ-F-019, тікети T-68 і T-72.
// На відміну від інших тестів, тут БД не в пам'яті, а у тимчасовому файлі. Перезапуск означає,
// що з'єднання закривається, файл відкривається заново і застосунок створюється з нуля.
const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const { openDatabase } = require('../../src/db/connection');
const { API, TEST_NOW, createTestContext } = require('../helpers/testContext');
const { registerAndLogin, login } = require('../helpers/api');
const {
  HOUR, book, myBookings, seatMap, seatStatus, seats, count,
} = require('../helpers/bookings');
const { adminLogin, adminCall, cancelBooking } = require('../helpers/admin');

const at = (offsetMs) => new Date(new Date(TEST_NOW).getTime() + offsetMs).toISOString();
const openDbs = [];
const bookSeats = (app, token, sessionId, ...pairs) => book(app, token, {
  sessionId, seats: seats(...pairs),
});

function tempDbFile() {
  return path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cbs-db-')), 'cinema.db');
}

// Перший запуск на новому файлі БД.
function start() {
  const dbPath = tempDbFile();
  const db = openDatabase(dbPath);
  openDbs.push(db);
  return { dbPath, ...createTestContext({ db }) };
}

// Закриває з'єднання і запускає застосунок заново на тих самих файлах БД і логу.
function restart(ctx, now = at(5 * 60 * 1000)) {
  ctx.db.close();
  const db = openDatabase(ctx.dbPath);
  openDbs.push(db);
  return { dbPath: ctx.dbPath, ...createTestContext({ db, logFilePath: ctx.logFilePath, now }) };
}

afterEach(() => {
  openDbs.splice(0).filter((db) => db.open).forEach((db) => db.close());
});

// Стан, створений через API: два фільми, зал, три сеанси, два користувачі, бронювання
// активні і скасовані, зокрема каскадно через скасування сеансу.
async function seedState(app) {
  const admin = await adminLogin(app);
  const call = (method, p, body) => adminCall(app, admin.token, method, p, body);
  const film = (await call('post', '/films', { title: 'Інтерстеллар', durationMinutes: 169, description: 'Драма' })).body;
  const film2 = (await call('post', '/films', { title: 'Матриця', durationMinutes: 136 })).body;
  const hall = (await call('post', '/halls', { name: 'Зал 1', rowsCount: 3, seatsPerRow: 4 })).body;
  const sessionA = (await call('post', '/sessions', { filmId: film.id, hallId: hall.id, startTime: at(2 * HOUR) })).body;
  const sessionB = (await call('post', '/sessions', { filmId: film2.id, hallId: hall.id, startTime: at(5 * HOUR) })).body;
  const sessionC = (await call('post', '/sessions', { filmId: film2.id, hallId: hall.id, startTime: at(8 * HOUR) })).body;

  const olena = await registerAndLogin(app);
  const petro = await registerAndLogin(app);
  const active = (await bookSeats(app, olena.token, sessionA.id, [2, 2], [2, 3])).body;
  const toCancel = (await bookSeats(app, olena.token, sessionA.id, [1, 1])).body;
  const petroActive = (await bookSeats(app, petro.token, sessionA.id, [3, 4])).body;
  const onCancelledSession = (await bookSeats(app, petro.token, sessionB.id, [1, 2])).body;
  expect((await cancelBooking(app, olena.token, toCancel.id)).status).toBe(200);
  const cancelled = await call('post', `/sessions/${sessionB.id}/cancel`, { reason: 'Технічні роботи в залі' });
  expect(cancelled.status).toBe(200);

  return {
    admin,
    users: { olena, petro },
    films: [film, film2],
    hall,
    sessions: { sessionA, sessionB, sessionC },
    bookings: {
      active, toCancel, petroActive, onCancelledSession,
    },
  };
}

// Усе, що система показує назовні, для порівняння до і після перезапуску.
async function snapshot(app, s) {
  const admin = await adminLogin(app);
  const get = async (p, token) => {
    const req = request(app).get(`${API}${p}`);
    const res = await (token ? req.set('Authorization', `Bearer ${token}`) : req);
    expect(res.status).toBe(200);
    return res.body;
  };
  return {
    films: await get('/admin/films', admin.token),
    halls: await get('/admin/halls', admin.token),
    afisha: await get('/sessions'),
    seatMaps: await Promise.all(Object.values(s.sessions).map((x) => get(`/sessions/${x.id}/seats`))),
    olenaBookings: await get('/bookings', s.users.olena.token),
    petroBookings: await get('/bookings', s.users.petro.token),
  };
}

function tableCounts(db) {
  return Object.fromEntries(['users', 'films', 'halls', 'sessions', 'bookings', 'booking_seats']
    .map((t) => [t, count(db, `SELECT COUNT(*) AS n FROM ${t}`)]));
}

describe('REQ-NF-002, дані зберігаються після перезапуску (T-68)', () => {
  test('[REQ-NF-002][T-68] фільми, зали, сеанси і бронювання після перезапуску такі самі, як до нього', async () => {
    const first = start();
    const state = await seedState(first.app);
    const before = await snapshot(first.app, state);
    const countsBefore = tableCounts(first.db);

    const restarted = restart(first);
    const after = await snapshot(restarted.app, state);

    expect(after).toEqual(before);
    expect(tableCounts(restarted.db)).toEqual(countsBefore);
    expect(before.films).toHaveLength(2);
    expect(before.halls).toHaveLength(1);
    const { sessionA, sessionC } = state.sessions;
    expect(before.afisha.map((x) => x.id)).toEqual([sessionA.id, sessionC.id]);
  });

  test('[REQ-NF-002][T-68] користувачі після перезапуску входять зі своїм паролем, виданий раніше токен дійсний', async () => {
    const first = start();
    const state = await seedState(first.app);

    const restarted = restart(first);
    const { email, password } = state.users.olena;
    const relogin = await login(restarted.app, { email, password });
    const oldToken = await myBookings(restarted.app, state.users.olena.token);

    expect(relogin.status).toBe(200);
    expect(relogin.body.user.id).toBe(state.users.olena.id);
    expect(oldToken.status).toBe(200);
    expect(count(restarted.db, "SELECT COUNT(*) AS n FROM users WHERE role = 'ADMIN'")).toBe(1);
  });

  test('[REQ-NF-002][T-68] скасовані бронювання після перезапуску лишаються скасованими разом з причиною', async () => {
    const first = start();
    const state = await seedState(first.app);

    const restarted = restart(first);
    const olena = (await myBookings(restarted.app, state.users.olena.token)).body;
    const petro = (await myBookings(restarted.app, state.users.petro.token)).body;
    const byId = (list, id) => list.find((b) => b.id === id);

    expect(byId(olena, state.bookings.active.id).status).toBe('ACTIVE');
    expect(byId(olena, state.bookings.toCancel.id)).toMatchObject({ status: 'CANCELLED', cancellationReason: null });
    expect(byId(olena, state.bookings.toCancel.id).cancelledAt).not.toBeNull();
    expect(byId(petro, state.bookings.onCancelledSession.id)).toMatchObject({
      status: 'CANCELLED',
      cancellationReason: 'Технічні роботи в залі',
      session: { id: state.sessions.sessionB.id, status: 'CANCELLED' },
    });
  });

  test('[REQ-NF-002][T-68] місця на схемі залу після перезапуску так само зайняті, а звільнені вільні', async () => {
    const first = start();
    const state = await seedState(first.app);
    const { sessionA } = state.sessions;

    const restarted = restart(first);
    const map = await seatMap(restarted.app, sessionA.id);
    const other = await registerAndLogin(restarted.app);
    const taken = await bookSeats(restarted.app, other.token, sessionA.id, [2, 2]);
    const freed = await bookSeats(restarted.app, other.token, sessionA.id, [1, 1]);

    expect(seatStatus(map, 2, 2)).toBe('TAKEN');
    expect(seatStatus(map, 2, 3)).toBe('TAKEN');
    expect(seatStatus(map, 3, 4)).toBe('TAKEN');
    expect(seatStatus(map, 1, 1)).toBe('FREE');
    expect(map.seats.filter((x) => x.status === 'TAKEN')).toHaveLength(3);
    expect(taken.status).toBe(409);
    expect(taken.body.code).toBe('SEATS_TAKEN');
    expect(freed.status).toBe(201);
  });
});

describe('REQ-LOG-004, лог і дані узгоджені після перезапуску (T-72)', () => {
  test('[REQ-LOG-004][T-72] після перезапуску старі записи логу лишаються без змін, нові дописуються в той самий файл', async () => {
    const first = start();
    const state = await seedState(first.app);
    const rawBefore = first.readLogRaw();

    const restarted = restart(first);
    const other = await registerAndLogin(restarted.app);
    await bookSeats(restarted.app, other.token, state.sessions.sessionC.id, [1, 1]);
    const rawAfter = restarted.readLogRaw();
    const entries = restarted.readLog();
    const newEntries = entries.slice(rawBefore.split('\n').filter((l) => l.trim()).length);

    expect(restarted.logFilePath).toBe(first.logFilePath);
    expect(rawBefore.length).toBeGreaterThan(0);
    expect(rawAfter.startsWith(rawBefore)).toBe(true);
    expect(newEntries.map((e) => e.event_type)).toEqual(
      expect.arrayContaining(['USER_REGISTERED', 'USER_LOGIN', 'BOOKING_CREATED']),
    );
    expect(newEntries.every((e) => e.timestamp >= at(5 * 60 * 1000))).toBe(true);
  });

  test('[REQ-LOG-004][REQ-NF-002][T-72] після перезапуску бронювання в БД узгоджені з записами логу про бронювання', async () => {
    const first = start();
    const state = await seedState(first.app);
    const restarted = restart(first);
    const other = await registerAndLogin(restarted.app);
    const { sessionC } = state.sessions;
    const late = (await bookSeats(restarted.app, other.token, sessionC.id, [1, 1])).body;
    expect((await cancelBooking(restarted.app, other.token, late.id)).status).toBe(200);

    const log = restarted.readLog();
    const success = (type) => log.filter((e) => e.event_type === type && e.status === 'SUCCESS');
    const created = success('BOOKING_CREATED').map((e) => e.entity_ids.bookingId);
    const cancelledByUser = success('BOOKING_CANCELLED').map((e) => e.entity_ids.bookingId);
    const cancelledBySession = success('SESSION_CANCELLED').flatMap((e) => e.entity_ids.bookingIds);
    const rows = restarted.db.prepare('SELECT id, user_id, session_id, status FROM bookings ORDER BY id').all();
    const ids = (status) => rows.filter((r) => !status || r.status === status).map((r) => r.id);

    // Кожне бронювання в БД має рівно один запис про створення, і навпаки.
    expect([...created].sort((a, b) => a - b)).toEqual(ids());
    // Кожне скасоване бронювання має рівно один запис про скасування, клієнтом або разом
    // із сеансом.
    expect([...cancelledByUser, ...cancelledBySession].sort((a, b) => a - b)).toEqual(ids('CANCELLED'));
    expect(ids('CANCELLED')).toEqual(expect.arrayContaining([state.bookings.toCancel.id, state.bookings.onCancelledSession.id, late.id]));
    // Сеанс, користувач і місця в записі збігаються з даними в БД.
    success('BOOKING_CREATED').forEach((e) => {
      const row = rows.find((r) => r.id === e.entity_ids.bookingId);
      const dbSeats = restarted.db.prepare('SELECT seat_row AS row, seat_number AS number FROM booking_seats WHERE booking_id = ? ORDER BY seat_row, seat_number')
        .all(row.id);
      expect(e.user_id).toBe(row.user_id);
      expect(e.entity_ids.sessionId).toBe(row.session_id);
      expect(e.entity_ids.seats).toEqual(dbSeats);
    });
  });
});
