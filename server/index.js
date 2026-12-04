import fs from 'fs';
import path from 'path';
import express from 'express';
import { currentDatabaseName, HttpError, initDb, userFromToken } from './db.js';
import { projectRoot } from './env.js';
import { seedIfEmpty } from './seed.js';
import { buildSnapshot } from './snapshot.js';
import {
  cancelByOrg,
  cancelByUser,
  completeBooking,
  confirmBooking,
  createBooking,
  createOrganization,
  createReview,
  createRoom,
  deleteMember,
  getRoomEgrnFile,
  inviteMember,
  loginUser,
  logoutUser,
  verifyTotpLogin,
  startTotpSetup,
  confirmTotpSetup,
  disableTotp,
  markNotificationRead,
  markPaid,
  registerUser,
  rejectBooking,
  requestPayment,
  updateMember,
  updateOrganization,
  updateRoom,
  uploadRoomEgrn,
  reviewPublication,
  setOrgTrusted,
  postBookingMessage,
  claimBookingChat,
  listBookingMessages,
  getDataRevision,
  getRoomPhotoFile,
  deleteRoom,
  deleteOrganization,
  deleteReview,
  deleteBooking,
  deleteNotification,
  deleteUser,
  hideReview,
  setUserBlocked,
} from './actions.js';
import { egrnUpload } from './uploads.js';

function asyncRoute(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch((error) => {
      if (error instanceof HttpError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      if (error?.code === '23505') {
        res.status(409).json({ error: 'Такая запись уже существует' });
        return;
      }
      console.error(error);
      res.status(500).json({ error: 'Внутренняя ошибка сервера' });
    });
  };
}

function requireUser(req) {
  if (!req.user) throw new HttpError(401, 'Войдите в аккаунт');
  return req.user;
}

async function sendState(res, user, extra = {}) {
  const snapshot = await buildSnapshot(user);
  res.json({ ...snapshot, ...extra });
}

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
      res.setHeader('Vary', 'Origin');
    }
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });
  app.use(express.json({ limit: '1mb' }));

  app.use(asyncRoute(async (req, res, next) => {
    if (!req.path.startsWith('/api')) {
      next();
      return;
    }
    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    req.authToken = token;
    const found = await userFromToken(token);
    req.user = found.user;
    req.invalidToken = found.invalid;
    next();
  }));

  app.get('/api/health', asyncRoute(async (_req, res) => {
    // Имя БД и другие детали инфраструктуры не отдаём в публичный ответ.
    res.json({ ok: true });
  }));

  app.get('/api/revision', asyncRoute(async (_req, res) => {
    const revision = await getDataRevision();
    res.json({ revision });
  }));

  app.get('/api/bootstrap', asyncRoute(async (req, res) => {
    const snapshot = await buildSnapshot(req.user);
    res.json({ ...snapshot, invalidToken: Boolean(req.invalidToken && req.authToken) });
  }));

  app.post('/api/auth/register', asyncRoute(async (req, res) => {
    const { token, user } = await registerUser(req.body);
    await sendState(res, user, { token });
  }));

  app.post('/api/auth/login', asyncRoute(async (req, res) => {
    const result = await loginUser(req.body);
    if (result.requiresTotp) {
      res.json({ requiresTotp: true, challengeToken: result.challengeToken });
      return;
    }
    await sendState(res, result.user, { token: result.token });
  }));

  app.post('/api/auth/totp/verify', asyncRoute(async (req, res) => {
    const { token, user } = await verifyTotpLogin(req.body);
    await sendState(res, user, { token });
  }));

  app.post('/api/auth/totp/setup', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const setup = await startTotpSetup(user);
    res.json(setup);
  }));

  app.post('/api/auth/totp/confirm', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    await confirmTotpSetup(user, req.body);
    await sendState(res, user, { totpEnabled: true });
  }));

  app.post('/api/auth/totp/disable', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    await disableTotp(user, req.body);
    await sendState(res, user, { totpEnabled: false });
  }));

  app.post('/api/auth/logout', asyncRoute(async (req, res) => {
    await logoutUser(req.authToken);
    await sendState(res, null);
  }));

  app.post('/api/organizations', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const organization = await createOrganization(user, req.body);
    await sendState(res, user, { organization });
  }));

  app.patch('/api/organizations/:id', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const organization = await updateOrganization(user, req.params.id, req.body);
    await sendState(res, user, { organization });
  }));

  app.post('/api/organizations/:id/delete', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    await deleteOrganization(user, req.params.id);
    await sendState(res, user);
  }));

  app.post('/api/members', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const member = await inviteMember(user, req.body);
    await sendState(res, user, { member });
  }));

  app.patch('/api/members/:id', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const member = await updateMember(user, req.params.id, req.body);
    await sendState(res, user, { member });
  }));

  app.delete('/api/members/:id', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    await deleteMember(user, req.params.id);
    await sendState(res, user);
  }));

  app.post('/api/rooms', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const room = await createRoom(user, req.body);
    await sendState(res, user, { room });
  }));

  app.patch('/api/rooms/:id', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const room = await updateRoom(user, req.params.id, req.body);
    await sendState(res, user, { room });
  }));

  app.post('/api/rooms/:id/delete', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    await deleteRoom(user, req.params.id);
    await sendState(res, user);
  }));

  app.get('/api/photos/:id', asyncRoute(async (req, res) => {
    const file = await getRoomPhotoFile(req.params.id);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
    res.send(file.data);
  }));

  app.post('/api/rooms/:id/egrn', (req, res, next) => {
    egrnUpload.single('file')(req, res, (error) => {
      if (error) {
        if (error instanceof HttpError) {
          res.status(error.status).json({ error: error.message });
          return;
        }
        if (error?.code === 'LIMIT_FILE_SIZE') {
          res.status(400).json({ error: 'Файл выписки слишком большой (макс. 8 МБ)' });
          return;
        }
        next(error);
        return;
      }
      next();
    });
  }, asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const room = await uploadRoomEgrn(user, req.params.id, req.file, req.body || {});
    await sendState(res, user, { room });
  }));

  app.get('/api/rooms/:id/egrn', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const file = await getRoomEgrnFile(user, req.params.id);
    res.download(file.filePath, file.fileName);
  }));

  app.post('/api/rooms/:id/review', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const room = await reviewPublication(user, req.params.id, req.body);
    await sendState(res, user, { room });
  }));

  app.post('/api/organizations/:id/trust', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const organization = await setOrgTrusted(user, req.params.id, req.body);
    await sendState(res, user, { organization });
  }));

  app.post('/api/bookings', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const booking = await createBooking(user, req.body);
    await sendState(res, user, { booking });
  }));

  app.post('/api/bookings/:id/confirm', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const booking = await confirmBooking(user, req.params.id);
    await sendState(res, user, { booking });
  }));

  app.post('/api/bookings/:id/reject', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const booking = await rejectBooking(user, req.params.id, req.body);
    await sendState(res, user, { booking });
  }));

  app.post('/api/bookings/:id/request-payment', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const booking = await requestPayment(user, req.params.id, req.body);
    await sendState(res, user, { booking });
  }));

  app.post('/api/bookings/:id/mark-paid', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const booking = await markPaid(user, req.params.id, req.body);
    await sendState(res, user, { booking });
  }));

  app.post('/api/bookings/:id/complete', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const booking = await completeBooking(user, req.params.id);
    await sendState(res, user, { booking });
  }));

  app.post('/api/bookings/:id/cancel', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const booking = await cancelByUser(user, req.params.id);
    await sendState(res, user, { booking });
  }));

  app.post('/api/bookings/:id/cancel-by-org', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const booking = await cancelByOrg(user, req.params.id);
    await sendState(res, user, { booking });
  }));

  app.get('/api/bookings/:id/messages', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const payload = await listBookingMessages(user, req.params.id, req.query.after);
    res.json(payload);
  }));

  app.post('/api/bookings/:id/messages', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const message = await postBookingMessage(user, req.params.id, req.body);
    await sendState(res, user, { message });
  }));

  app.post('/api/bookings/:id/chat-claim', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const booking = await claimBookingChat(user, req.params.id, req.body);
    await sendState(res, user, { booking });
  }));

  app.post('/api/reviews', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const review = await createReview(user, req.body);
    await sendState(res, user, { review });
  }));

  app.post('/api/reviews/:id/hide', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    const review = await hideReview(user, req.params.id, req.body);
    await sendState(res, user, { review });
  }));

  app.post('/api/reviews/:id/delete', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    await deleteReview(user, req.params.id);
    await sendState(res, user);
  }));

  app.post('/api/bookings/:id/delete', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    await deleteBooking(user, req.params.id);
    await sendState(res, user);
  }));

  app.post('/api/users/:id/block', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    await setUserBlocked(user, req.params.id, req.body);
    await sendState(res, user);
  }));

  app.post('/api/users/:id/delete', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    await deleteUser(user, req.params.id);
    await sendState(res, user);
  }));

  app.post('/api/notifications/:id/read', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    await markNotificationRead(user, req.params.id);
    await sendState(res, user);
  }));

  app.post('/api/notifications/:id/delete', asyncRoute(async (req, res) => {
    const user = requireUser(req);
    await deleteNotification(user, req.params.id);
    await sendState(res, user);
  }));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Не найдено' });
  });

  if (process.argv.includes('--serve')) {
    const dist = path.join(projectRoot, 'dist');
    const indexFile = path.join(dist, 'index.html');
    if (fs.existsSync(indexFile)) {
      app.use(express.static(dist));
      app.use((req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') return next();
        if (req.path.startsWith('/api')) return next();
        res.sendFile(indexFile);
      });
    } else {
      console.warn('Сборка фронтенда не найдена. Сначала выполните: npm run build');
    }
  }

  app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error);
    if (error?.type === 'entity.parse.failed' || (error instanceof SyntaxError && 'body' in error)) {
      res.status(400).json({ error: 'Некорректный JSON' });
      return;
    }
    console.error(error);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  });

  return app;
}

const port = Number(process.env.PORT || 4000);
const host = process.env.HOST || '0.0.0.0';

try {
  await initDb();
  // Демо-аккаунты нужны локальной разработке. На npm start их не создаём, чтобы на хостинге не появлялись известные пароли.
  if (process.env.SEED_DEMO === '1' || !process.argv.includes('--serve')) {
    await seedIfEmpty();
  }
} catch (error) {
  console.error('Не удалось подготовить PostgreSQL.');
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

const server = createApp().listen(port, host, () => {
  const shownHost = host === '0.0.0.0' ? '127.0.0.1' : host;
  console.log(`RentSlot API: http://${shownHost}:${port}`);
  console.log(`База данных: ${currentDatabaseName()}`);
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') console.error(`Порт ${port} уже занят.`);
  else console.error(error);
  process.exit(1);
});
