import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { HttpError, hashToken, pool, withTx } from './db.js';
import { mapBooking, mapBookingMessage, mapMember, mapOrganization, mapRoom } from './map.js';
import { egrnPath, deleteEgrnFile } from './uploads.js';
import { generateSlug } from './slug.js';
import { assertHours, normalizeTime } from './hours.js';
import {
  ACTIVE_BOOKING_STATUSES,
  ASSIGNABLE_ROLES,
  BOOKING_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  RENT_TYPES,
  ROOM_STATUSES,
  ROOM_TYPES,
  USER_CANCELLABLE_STATUSES,
  VISIBILITIES,
} from './constants.js';
import {
  otpAuthUrl,
  newTotpSecret,
  otpQrUrl,
  checkTotp,
} from './totp.js';

function requireAdmin(user) {
  if (!user || user.role !== 'GLOBAL_ADMIN') {
    throw new HttpError(403, 'Доступ только для администратора площадки');
  }
  return user;
}

const activeStatuses = ACTIVE_BOOKING_STATUSES.map((status) => `'${status}'`).join(', ');

function statusError(status) {
  throw new HttpError(400, `Действие недоступно для заявки в статусе «${BOOKING_STATUS_LABELS[status] || status}»`);
}

function parseDate(value, label) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new HttpError(400, `Некорректная дата ${label}`);
  return date;
}

function formatDate(value) {
  const date = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatPrice(price) {
  const amount = Number(price) || 0;
  if (amount === 0) return 'Бесплатно';
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function calculatePrice(room, startsAt, endsAt) {
  const durationMs = endsAt.getTime() - startsAt.getTime();
  switch (room.rent_type) {
    case 'HOURLY':
      return (Number(room.price_per_hour) || 0) * Math.ceil(durationMs / (1000 * 60 * 60));
    case 'DAILY':
      return (Number(room.price_per_day) || 0) * Math.ceil(durationMs / (1000 * 60 * 60 * 24));
    case 'WEEKLY':
      return (Number(room.price_per_week) || 0) * Math.ceil(durationMs / (1000 * 60 * 60 * 24 * 7));
    case 'MONTHLY':
      return (Number(room.price_per_month) || 0) * Math.ceil(durationMs / (1000 * 60 * 60 * 24 * 30));
    default:
      return 0;
  }
}

function bookingLabel(room, booking) {
  return `«${room.name}» на ${formatDate(booking.starts_at)}`;
}

async function notify(client, userId, type, title, message, bookingId = null) {
  await client.query(
    `INSERT INTO notifications (id, user_id, type, title, message, booking_id) VALUES ($1, $2, $3, $4, $5, $6)`,
    [crypto.randomUUID(), userId, type, title, message, bookingId],
  );
}

async function notifyOrgAdmins(client, booking, actor, room, type, title, message, { respectChatClaim = false } = {}) {
  if (respectChatClaim && booking.chat_claimed_by) {
    if (booking.chat_claimed_by !== actor.id) {
      await notify(client, booking.chat_claimed_by, type, title, message, booking.id);
    }
    return;
  }
  const managers = await client.query(
    `SELECT user_id FROM organization_members
     WHERE organization_id = $1 AND status = 'ACTIVE' AND role IN ('OWNER', 'ADMIN') AND user_id <> $2`,
    [booking.organization_id, actor.id],
  );
  for (const manager of managers.rows) {
    await notify(client, manager.user_id, type, title, message, booking.id);
  }
}

async function membership(client, orgId, userId) {
  const result = await client.query(
    `SELECT * FROM organization_members WHERE organization_id = $1 AND user_id = $2`,
    [orgId, userId],
  );
  return result.rows[0] || null;
}

function isManager(member) {
  return !!member && member.status === 'ACTIVE' && (member.role === 'OWNER' || member.role === 'ADMIN');
}

function isOwner(member) {
  return !!member && member.status === 'ACTIVE' && member.role === 'OWNER';
}

function isSiteAdmin(user) {
  return Boolean(user && String(user.role || '').toUpperCase() === 'GLOBAL_ADMIN');
}

async function requireManager(client, orgId, user, message) {
  if (isSiteAdmin(user)) return { role: 'SITE_ADMIN', status: 'ACTIVE', user_id: user.id };
  const member = await membership(client, orgId, user.id);
  if (!isManager(member)) throw new HttpError(403, message);
  return member;
}

async function requireOwner(client, orgId, user, message) {
  // Суперадмин площадки = полный доступ владельца в любой организации
  if (isSiteAdmin(user)) return { role: 'SITE_ADMIN', status: 'ACTIVE', user_id: user.id };
  const member = await membership(client, orgId, user.id);
  if (!isOwner(member)) throw new HttpError(403, message || 'Только владелец организации может выполнить это действие');
  return member;
}

async function nextSlug(client, table, base, exceptId = null) {
  const root = (base || 'item').slice(0, 80) || 'item';
  let slug = root;
  for (let i = 2; i < 100; i += 1) {
    const result = table === 'rooms'
      ? await client.query('SELECT id FROM rooms WHERE slug = $1', [slug])
      : await client.query('SELECT id FROM organizations WHERE slug = $1', [slug]);
    if (result.rows.length === 0 || result.rows[0].id === exceptId) return slug;
    slug = `${root.slice(0, 70)}-${i}`;
  }
  throw new HttpError(400, 'Не удалось подобрать адрес страницы');
}

function cleanHttpUrl(value, message) {
  const url = String(value || '').trim();
  if (!url) return null;
  if (url.length > 2000 || !/^https?:\/\//i.test(url)) throw new HttpError(400, message);
  return url;
}

const MAX_PHOTO_BYTES = 500 * 1024;

function cleanPhotos(list) {
  if (!Array.isArray(list)) throw new HttpError(400, 'Некорректный список фото');
  const items = [];
  for (const item of list.slice(0, 8)) {
    const raw = typeof item === 'string' ? item : item?.url;
    const url = String(raw || '').trim();
    if (!url) continue;
    if (/^https?:\/\//i.test(url)) {
      items.push({ kind: 'url', url: cleanHttpUrl(url, 'Ссылка на фото должна начинаться с http:// или https://') });
      continue;
    }
    if (/^\/api\/photos\/[a-zA-Z0-9-]+$/i.test(url)) {
      items.push({ kind: 'ref', url });
      continue;
    }
    const match = url.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
    if (!match) {
      throw new HttpError(400, 'Фото: укажите https-ссылку или загрузите изображение с устройства');
    }
    const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
    const data = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
    if (!data.length) throw new HttpError(400, 'Пустой файл фото');
    if (data.length > MAX_PHOTO_BYTES) {
      throw new HttpError(400, 'Фото слишком большое после сжатия (макс. 500 КБ). Выберите другое изображение');
    }
    items.push({ kind: 'data', mime, data });
  }
  return items;
}

async function replacePhotos(client, roomId, items) {
  const prepared = [];
  for (const item of items) {
    if (item.kind === 'ref') {
      const photoId = item.url.split('/').pop();
      const existing = await client.query(
        `SELECT url, mime_type, data FROM room_photos WHERE id = $1 AND room_id = $2`,
        [photoId, roomId],
      );
      if (!existing.rows[0]) throw new HttpError(400, 'Одно из фото не найдено. Загрузите его заново');
      const row = existing.rows[0];
      if (row.data) prepared.push({ kind: 'data', mime: row.mime_type || 'image/jpeg', data: row.data });
      else prepared.push({ kind: 'url', url: row.url });
    } else {
      prepared.push(item);
    }
  }

  await client.query('DELETE FROM room_photos WHERE room_id = $1', [roomId]);
  for (let index = 0; index < prepared.length; index += 1) {
    const id = crypto.randomUUID();
    const item = prepared[index];
    if (item.kind === 'data') {
      await client.query(
        `INSERT INTO room_photos (id, room_id, url, sort_order, mime_type, data)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [id, roomId, `/api/photos/${id}`, index, item.mime, item.data],
      );
    } else {
      await client.query(
        `INSERT INTO room_photos (id, room_id, url, sort_order) VALUES ($1, $2, $3, $4)`,
        [id, roomId, item.url, index],
      );
    }
  }
}

async function roomPlusPhotos(client, roomId) {
  const room = await client.query('SELECT * FROM rooms WHERE id = $1', [roomId]);
  const photos = await client.query(
    `SELECT id, room_id, url, sort_order, created_at, mime_type, (data IS NOT NULL) AS has_data
     FROM room_photos WHERE room_id = $1 ORDER BY sort_order, created_at`,
    [roomId],
  );
  return mapRoom(room.rows[0], photos.rows, { includeEgrnMeta: true });
}

export async function getRoomPhotoFile(photoId) {
  const result = await pool.query(
    `SELECT data, mime_type FROM room_photos WHERE id = $1`,
    [photoId],
  );
  const row = result.rows[0];
  if (!row?.data) throw new HttpError(404, 'Фото не найдено');
  return { data: row.data, mimeType: row.mime_type || 'image/jpeg' };
}

function assertPublicListing(roomLike, { orgTrusted = false } = {}) {
  const visibility = roomLike.visibility || roomLike.room_visibility;
  if (visibility !== 'PUBLIC') return;
  if (!roomLike.not_apartment_confirmed && !roomLike.notApartmentConfirmed) {
    throw new HttpError(400, 'Для публичного объявления подтвердите, что объект не является квартирой');
  }
  if (orgTrusted) return;
  if (!roomLike.egrn_storage_key && roomLike.status === 'ACTIVE') {
    throw new HttpError(400, 'Для публикации приложите выписку ЕГРН об объекте недвижимости');
  }
  if (roomLike.status === 'ACTIVE' && roomLike.publication_status && roomLike.publication_status !== 'APPROVED') {
    throw new HttpError(400, 'Публикация ещё не одобрена администратором площадки');
  }
}

function priceFor(rentType, body) {
  const raw = rentType === 'HOURLY' ? body.pricePerHour
    : rentType === 'DAILY' ? body.pricePerDay
    : rentType === 'WEEKLY' ? body.pricePerWeek
    : body.pricePerMonth;
  if (raw == null || raw === '') return 0;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0 || value > 100000000) throw new HttpError(400, 'Укажите корректную цену');
  return Math.round(value * 100) / 100;
}

function pricesFor(rentType, body) {
  const price = priceFor(rentType, body);
  return {
    price_per_hour: rentType === 'HOURLY' ? price : null,
    price_per_day: rentType === 'DAILY' ? price : null,
    price_per_week: rentType === 'WEEKLY' ? price : null,
    price_per_month: rentType === 'MONTHLY' ? price : null,
  };
}

function oneOf(value, allowed, message) {
  if (!allowed.includes(value)) throw new HttpError(400, message);
  return value;
}

const ENTITY_TYPES = ['INDIVIDUAL', 'LEGAL_ENTITY'];

export async function registerUser(body) {
  const name = String(body?.name || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();
  const password = String(body?.password || '');
  const entityType = oneOf(body?.entityType || 'INDIVIDUAL', ENTITY_TYPES, 'Укажите, вы физическое или юридическое лицо');
  if (name.length < 2) throw new HttpError(400, 'Имя должно содержать минимум 2 символа');
  if (name.length > 100) throw new HttpError(400, 'Имя слишком длинное');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Укажите корректный email');
  if (password.length < 8) throw new HttpError(400, 'Пароль должен содержать минимум 8 символов');
  if (password.length > 200) throw new HttpError(400, 'Пароль слишком длинный');

  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rows.length > 0) throw new HttpError(400, 'Пользователь с таким email уже зарегистрирован');

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await pool.query(
    `INSERT INTO users (id, email, password_hash, name, entity_type, role)
     VALUES ($1, $2, $3, $4, $5, 'USER')
     RETURNING id, email, name, phone, entity_type, role, created_at, updated_at`,
    [crypto.randomUUID(), email, passwordHash, name, entityType],
  );
  const token = await createSession(user.rows[0].id);
  return { token, user: user.rows[0] };
}

export async function loginUser(body) {
  const email = String(body?.email || '').trim().toLowerCase();
  const password = String(body?.password || '');
  if (!email || !password) throw new HttpError(400, 'Введите email и пароль');

  await pool.query('DELETE FROM sessions WHERE expires_at < now()');
  await pool.query('DELETE FROM auth_challenges WHERE expires_at < now()');
  const result = await pool.query(
    `SELECT id, email, name, phone, entity_type, role, blocked, totp_enabled, totp_secret, created_at, updated_at, password_hash
     FROM users WHERE email = $1`,
    [email],
  );
  const invalid = () => { throw new HttpError(401, 'Неверный email или пароль'); };
  if (result.rows.length === 0) invalid();
  const row = result.rows[0];
  const matches = await bcrypt.compare(password, row.password_hash);
  if (!matches) invalid();
  if (row.blocked) throw new HttpError(403, 'Аккаунт заблокирован администрацией площадки');

  if (row.role === 'GLOBAL_ADMIN' && row.totp_enabled) {
    if (!row.totp_secret) throw new HttpError(500, 'TOTP настроен некорректно');
    const challengeToken = await makeChallenge(row.id, 'totp_login');
    return { requiresTotp: true, challengeToken };
  }

  const token = await createSession(row.id);
  delete row.password_hash;
  delete row.totp_secret;
  return { token, user: row };
}

export async function verifyTotpLogin(body) {
  const challengeToken = String(body?.challengeToken || '').trim();
  const code = String(body?.code || '').trim();
  if (!challengeToken || !code) throw new HttpError(400, 'Введите код из приложения');

  await pool.query('DELETE FROM auth_challenges WHERE expires_at < now()');
  const challenge = await pool.query(
    `SELECT user_id FROM auth_challenges
     WHERE token_hash = $1 AND purpose = 'totp_login' AND expires_at > now()`,
    [hashToken(challengeToken)],
  );
  if (challenge.rows.length === 0) {
    throw new HttpError(401, 'Сессия входа истекла. Войдите снова');
  }

  const userId = challenge.rows[0].user_id;
  const userResult = await pool.query(
    `SELECT id, email, name, phone, entity_type, role, totp_enabled, totp_secret, created_at, updated_at
     FROM users WHERE id = $1`,
    [userId],
  );
  if (userResult.rows.length === 0) throw new HttpError(401, 'Пользователь не найден');
  const row = userResult.rows[0];
  if (row.role !== 'GLOBAL_ADMIN' || !row.totp_enabled || !row.totp_secret) {
    throw new HttpError(400, 'Для этого аккаунта TOTP не требуется');
  }
  if (!checkTotp(row.totp_secret, code)) {
    throw new HttpError(401, 'Неверный код аутентификатора');
  }

  await pool.query('DELETE FROM auth_challenges WHERE token_hash = $1', [hashToken(challengeToken)]);
  const token = await createSession(row.id);
  delete row.totp_secret;
  return { token, user: row };
}

export async function startTotpSetup(user) {
  requireAdmin(user);
  const current = await pool.query(
    'SELECT email, totp_enabled FROM users WHERE id = $1',
    [user.id],
  );
  if (current.rows.length === 0) throw new HttpError(404, 'Пользователь не найден');
  if (current.rows[0].totp_enabled) {
    throw new HttpError(400, 'TOTP уже включён. Чтобы перенастроить, сначала отключите его');
  }

  const secret = newTotpSecret();
  await pool.query(
    `UPDATE users SET totp_secret = $2, totp_enabled = false, updated_at = now() WHERE id = $1`,
    [user.id, secret],
  );
  const otpauthUrl = otpAuthUrl({ secret, email: current.rows[0].email });
  const qrDataUrl = await otpQrUrl(otpauthUrl);
  return { secret, otpauthUrl, qrDataUrl };
}

export async function confirmTotpSetup(user, body) {
  requireAdmin(user);
  const code = String(body?.code || '').trim();
  if (!code) throw new HttpError(400, 'Введите код из приложения');

  const result = await pool.query(
    'SELECT totp_secret, totp_enabled FROM users WHERE id = $1',
    [user.id],
  );
  if (result.rows.length === 0) throw new HttpError(404, 'Пользователь не найден');
  const row = result.rows[0];
  if (row.totp_enabled) throw new HttpError(400, 'TOTP уже включён');
  if (!row.totp_secret) throw new HttpError(400, 'Сначала сгенерируйте QR-код');
  if (!checkTotp(row.totp_secret, code)) {
    throw new HttpError(401, 'Неверный код. Проверьте время на телефоне и попробуйте снова');
  }

  await pool.query(
    `UPDATE users SET totp_enabled = true, updated_at = now() WHERE id = $1`,
    [user.id],
  );
  return { totpEnabled: true };
}

export async function disableTotp(user, body) {
  requireAdmin(user);
  const code = String(body?.code || '').trim();
  if (!code) throw new HttpError(400, 'Введите текущий код из приложения');

  const result = await pool.query(
    'SELECT totp_secret, totp_enabled FROM users WHERE id = $1',
    [user.id],
  );
  if (result.rows.length === 0) throw new HttpError(404, 'Пользователь не найден');
  const row = result.rows[0];
  if (!row.totp_enabled || !row.totp_secret) {
    throw new HttpError(400, 'TOTP не включён');
  }
  if (!checkTotp(row.totp_secret, code)) {
    throw new HttpError(401, 'Неверный код аутентификатора');
  }

  await pool.query(
    `UPDATE users SET totp_secret = NULL, totp_enabled = false, updated_at = now() WHERE id = $1`,
    [user.id],
  );
  return { totpEnabled: false };
}

async function makeChallenge(userId, purpose) {
  const token = crypto.randomBytes(32).toString('hex');
  await pool.query(
    `INSERT INTO auth_challenges (token_hash, user_id, purpose, expires_at)
     VALUES ($1, $2, $3, now() + interval '5 minutes')`,
    [hashToken(token), userId, purpose],
  );
  return token;
}

async function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  await pool.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '30 days')`,
    [hashToken(token), userId],
  );
  return token;
}

export async function logoutUser(token) {
  if (token) await pool.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
}

export async function createOrganization(user, body) {
  const name = String(body?.name || '').trim();
  if (name.length < 2 || name.length > 200) {
    throw new HttpError(400, 'Название организации должно содержать минимум 2 символа');
  }
  const description = String(body?.description || '').trim();
  if (description.length > 5000) throw new HttpError(400, 'Описание слишком длинное');
  const logo = body?.logo ? cleanHttpUrl(body.logo, 'Ссылка на логотип должна начинаться с http:// или https://') : null;
  const entityType = oneOf(
    body?.entityType || user.entity_type || 'INDIVIDUAL',
    ENTITY_TYPES,
    'Укажите тип лица организации',
  );

  return withTx(async (client) => {
    const duplicate = await client.query('SELECT id FROM organizations WHERE lower(name) = lower($1)', [name]);
    if (duplicate.rows.length > 0) throw new HttpError(400, 'Организация с таким названием уже существует');
    const slug = await nextSlug(client, 'organizations', generateSlug(name) || 'org');
    const id = crypto.randomUUID();
    const inserted = await client.query(
      `INSERT INTO organizations (id, name, slug, description, logo, entity_type, owner_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [id, name, slug, description || null, logo, entityType, user.id],
    );
    const joined = new Date().toISOString();
    await client.query(
      `INSERT INTO organization_members (id, organization_id, user_id, role, invited_at, joined_at, status)
       VALUES ($1, $2, $3, 'OWNER', $4, $4, 'ACTIVE')`,
      [crypto.randomUUID(), id, user.id, joined],
    );
    return mapOrganization(inserted.rows[0]);
  });
}

export async function updateOrganization(user, orgId, body) {
  return withTx(async (client) => {
    const current = await client.query('SELECT * FROM organizations WHERE id = $1 FOR UPDATE', [orgId]);
    if (current.rows.length === 0) throw new HttpError(404, 'Организация не найдена');
    await requireOwner(client, orgId, user, 'Только владелец может изменять настройки');

    const name = String(body?.name ?? current.rows[0].name).trim();
    if (name.length < 2 || name.length > 200) throw new HttpError(400, 'Название организации должно содержать минимум 2 символа');
    const duplicate = await client.query(
      'SELECT id FROM organizations WHERE lower(name) = lower($1) AND id <> $2',
      [name, orgId],
    );
    if (duplicate.rows.length > 0) throw new HttpError(400, 'Организация с таким названием уже существует');

    const description = String(body?.description ?? current.rows[0].description ?? '').trim();
    if (description.length > 5000) throw new HttpError(400, 'Описание слишком длинное');
    const logo = body?.logo === undefined
      ? current.rows[0].logo
      : (String(body.logo || '').trim()
        ? cleanHttpUrl(body.logo, 'Ссылка на логотип должна начинаться с http:// или https://')
        : null);

    const entityType = body?.entityType === undefined
      ? current.rows[0].entity_type
      : oneOf(body.entityType, ENTITY_TYPES, 'Укажите тип лица организации');

    let discount = current.rows[0].employee_discount_percent;
    if (body?.employeeDiscountPercent !== undefined) {
      discount = Number(body.employeeDiscountPercent);
      if (!Number.isFinite(discount) || discount < 0 || discount > 100) {
        throw new HttpError(400, 'Скидка для сотрудников должна быть от 0 до 100%');
      }
      discount = Math.round(discount * 100) / 100;
    }

    const updated = await client.query(
      `UPDATE organizations
       SET name = $2, description = $3, logo = $4, entity_type = $5, employee_discount_percent = $6, updated_at = now()
       WHERE id = $1
       RETURNING *`,
      [orgId, name, description || null, logo, entityType, discount],
    );
    return mapOrganization(updated.rows[0]);
  });
}

export async function inviteMember(user, body) {
  const orgId = String(body?.organizationId || '');
  const email = String(body?.email || '').trim().toLowerCase();
  const role = String(body?.role || 'EMPLOYEE');
  if (!ASSIGNABLE_ROLES.includes(role)) throw new HttpError(400, 'В организации может быть только один владелец');
  if (!email) throw new HttpError(400, 'Укажите email пользователя');

  const account = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  if (account.rows.length === 0) throw new HttpError(400, 'Пользователь с таким email не найден');

  return withTx(async (client) => {
    await requireOwner(client, orgId, user, 'Только владелец может приглашать сотрудников');
    const existing = await membership(client, orgId, account.rows[0].id);
    if (existing) throw new HttpError(400, 'Этот пользователь уже участник организации');
    const joined = new Date().toISOString();
    const inserted = await client.query(
      `INSERT INTO organization_members (id, organization_id, user_id, role, invited_at, joined_at, status)
       VALUES ($1, $2, $3, $4, $5, $5, 'ACTIVE')
       RETURNING *`,
      [crypto.randomUUID(), orgId, account.rows[0].id, role, joined],
    );
    return mapMember(inserted.rows[0]);
  });
}

export async function updateMember(user, memberId, body) {
  return withTx(async (client) => {
    const current = await client.query('SELECT * FROM organization_members WHERE id = $1 FOR UPDATE', [memberId]);
    if (current.rows.length === 0) throw new HttpError(404, 'Участник не найден');
    const target = current.rows[0];
    await requireOwner(client, target.organization_id, user, 'Только владелец может управлять сотрудниками');
    if (target.role === 'OWNER') throw new HttpError(400, 'Нельзя изменить учётную запись владельца');

    const role = body?.role ? oneOf(body.role, ASSIGNABLE_ROLES, 'В организации может быть только один владелец') : target.role;
    const status = body?.status ? oneOf(body.status, ['ACTIVE', 'BLOCKED'], 'Некорректный статус') : target.status;
    const updated = await client.query(
      `UPDATE organization_members SET role = $2, status = $3 WHERE id = $1 RETURNING *`,
      [memberId, role, status],
    );
    return mapMember(updated.rows[0]);
  });
}

export async function deleteMember(user, memberId) {
  await withTx(async (client) => {
    const current = await client.query('SELECT * FROM organization_members WHERE id = $1 FOR UPDATE', [memberId]);
    if (current.rows.length === 0) throw new HttpError(404, 'Участник не найден');
    const target = current.rows[0];
    await requireOwner(client, target.organization_id, user, 'Только владелец может управлять сотрудниками');
    if (target.role === 'OWNER') throw new HttpError(400, 'Нельзя удалить владельца');
    await client.query('DELETE FROM organization_members WHERE id = $1', [memberId]);
  });
}

function roomFields(body, { partial }) {
  const fields = {};
  if (!partial || body.name !== undefined) {
    const name = String(body.name || '').trim();
    if (name.length < 3 || name.length > 200) throw new HttpError(400, 'Название должно содержать минимум 3 символа');
    fields.name = name;
  }
  if (!partial || body.description !== undefined) {
    const description = String(body.description || '').trim();
    if (description.length > 5000) throw new HttpError(400, 'Описание слишком длинное');
    fields.description = description;
  }
  if (!partial || body.address !== undefined) {
    const address = String(body.address || '').trim();
    if (!address || address.length > 300) throw new HttpError(400, 'Укажите адрес');
    fields.address = address;
  }
  if (!partial || body.city !== undefined) {
    const city = String(body.city || '').trim() || 'Москва';
    if (city.length > 100) throw new HttpError(400, 'Слишком длинное название города');
    fields.city = city;
  }
  if (!partial || body.capacity !== undefined) {
    const capacity = Number(body.capacity);
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100000) throw new HttpError(400, 'Укажите вместимость');
    fields.capacity = capacity;
  }
  if (!partial || body.area !== undefined) {
    if (body.area == null || body.area === '') fields.area = null;
    else {
      const area = Number(body.area);
      if (!Number.isFinite(area) || area < 0 || area > 1000000) throw new HttpError(400, 'Укажите корректную площадь');
      fields.area = Math.round(area * 100) / 100;
    }
  }
  if (!partial || body.roomType !== undefined) {
    fields.room_type = oneOf(body.roomType, ROOM_TYPES, 'Выберите тип помещения');
  }
  if (!partial || body.visibility !== undefined) {
    fields.visibility = oneOf(body.visibility, VISIBILITIES, 'Выберите видимость');
  }
  if (!partial || body.rentType !== undefined) {
    fields.rent_type = oneOf(body.rentType, RENT_TYPES, 'Выберите тип аренды');
    Object.assign(fields, pricesFor(fields.rent_type, body));
  }
  if (!partial) {
    fields.min_booking_duration = 60;
  }
  if (!partial || body.openTime !== undefined || body.closeTime !== undefined) {
    const openTime = normalizeTime(body.openTime ?? '09:00', 'время открытия');
    const closeTime = normalizeTime(body.closeTime ?? '21:00', 'время закрытия');
    if (closeTime <= openTime) {
      throw new HttpError(400, 'Время закрытия должно быть позже времени открытия');
    }
    fields.open_time = openTime;
    fields.close_time = closeTime;
  }
  if (!partial || body.status !== undefined) {
    fields.status = oneOf(body.status || 'ACTIVE', ROOM_STATUSES, 'Некорректный статус помещения');
  }
  if (body.currency !== undefined || !partial) {
    const currency = String(body.currency || 'RUB').trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) throw new HttpError(400, 'Некорректная валюта');
    fields.currency = currency;
  }
  return fields;
}

export async function createRoom(user, body) {
  const orgId = String(body?.organizationId || '');
  const fields = roomFields(body, { partial: false });
  const photos = cleanPhotos(body?.photos || []);
  const notApartmentConfirmed = Boolean(body?.notApartmentConfirmed);
  if (fields.visibility === 'PUBLIC' && !notApartmentConfirmed) {
    throw new HttpError(400, 'Для публичного объявления подтвердите, что объект не является квартирой');
  }
  return withTx(async (client) => {
    if (!isSiteAdmin(user)) {
      await requireOwner(client, orgId, user, 'Только владелец может создавать помещения');
    }
    const orgResult = await client.query('SELECT trusted FROM organizations WHERE id = $1', [orgId]);
    if (orgResult.rows.length === 0) throw new HttpError(404, 'Организация не найдена');
    const orgTrusted = Boolean(orgResult.rows[0].trusted);

    let status = fields.status;
    let publicationStatus = 'DRAFT';
    if (fields.visibility === 'PUBLIC') {
      if (orgTrusted) {
        status = 'ACTIVE';
        publicationStatus = 'APPROVED';
      } else {
        status = 'INACTIVE';
        publicationStatus = 'DRAFT';
      }
    } else {
      publicationStatus = 'APPROVED';
    }

    const slug = await nextSlug(client, 'rooms', String(body.slug || '').trim() || generateSlug(fields.name));
    const id = crypto.randomUUID();
    await client.query(
      `INSERT INTO rooms (
        id, organization_id, name, slug, description, address, city, capacity, area,
        room_type, visibility, rent_type, price_per_hour, price_per_day, price_per_week, price_per_month,
        currency, min_booking_duration, open_time, close_time, status, publication_status, not_apartment_confirmed
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)`,
      [
        id, orgId, fields.name, slug, fields.description, fields.address, fields.city, fields.capacity, fields.area,
        fields.room_type, fields.visibility, fields.rent_type,
        fields.price_per_hour, fields.price_per_day, fields.price_per_week, fields.price_per_month,
        fields.currency, fields.min_booking_duration, fields.open_time, fields.close_time,
        status, publicationStatus, notApartmentConfirmed,
      ],
    );
    await replacePhotos(client, id, photos);
    return roomPlusPhotos(client, id);
  });
}

export async function updateRoom(user, roomId, body) {
  return withTx(async (client) => {
    const current = await client.query('SELECT * FROM rooms WHERE id = $1 FOR UPDATE', [roomId]);
    if (current.rows.length === 0) throw new HttpError(404, 'Помещение не найдено');
    const room = current.rows[0];
    // GLOBAL_ADMIN проходит requireOwner; явная проверка на случай старых сессий/кэша
    if (!isSiteAdmin(user)) {
      await requireOwner(client, room.organization_id, user, 'Только владелец может редактировать помещения');
    }
    if (body?.organizationId && body.organizationId !== room.organization_id) {
      throw new HttpError(400, 'Нельзя перенести помещение в другую организацию');
    }

    const orgResult = await client.query('SELECT trusted FROM organizations WHERE id = $1', [room.organization_id]);
    const orgTrusted = Boolean(orgResult.rows[0]?.trusted);
    const fields = roomFields(body || {}, { partial: true });
    if (body?.slug) {
      fields.slug = await nextSlug(client, 'rooms', generateSlug(body.slug) || room.slug, room.id);
    }
    if (body?.notApartmentConfirmed !== undefined) {
      fields.not_apartment_confirmed = Boolean(body.notApartmentConfirmed);
    }
    const nextVisibility = fields.visibility || room.visibility;
    let nextStatus = fields.status || room.status;
    const nextConfirmed = fields.not_apartment_confirmed ?? room.not_apartment_confirmed;

    if (nextVisibility === 'PUBLIC' && nextStatus === 'ACTIVE') {
      if (isSiteAdmin(user)) {
        // Суперадмин площадки может принудительно активировать объявление.
        fields.publication_status = 'APPROVED';
      } else {
        if (!orgTrusted && room.publication_status !== 'APPROVED') {
          throw new HttpError(400, 'Публикация должна быть одобрена администратором площадки');
        }
        assertPublicListing({
          visibility: nextVisibility,
          status: nextStatus,
          not_apartment_confirmed: nextConfirmed,
          egrn_storage_key: room.egrn_storage_key,
          publication_status: orgTrusted ? 'APPROVED' : room.publication_status,
        }, { orgTrusted });
        if (orgTrusted) fields.publication_status = 'APPROVED';
      }
    }

    // Доверенная организация может снова активировать уже одобренное/своё объявление.
    if (nextVisibility === 'PUBLIC' && nextStatus === 'ACTIVE' && orgTrusted) {
      fields.publication_status = 'APPROVED';
    }

    // Смена контента у недоверенного публичного объявления снимает автопубликацию.
    if (
      nextVisibility === 'PUBLIC'
      && !orgTrusted
      && (body?.name !== undefined || body?.address !== undefined || body?.description !== undefined)
      && room.publication_status === 'APPROVED'
      && nextStatus === 'ACTIVE'
    ) {
      /* оставляем APPROVED — правки не требуют повторной модерации */
    }

    if (fields.status === 'INACTIVE' && nextVisibility === 'PUBLIC' && !orgTrusted) {
      nextStatus = 'INACTIVE';
    }

    const columns = Object.keys(fields);
    if (columns.length > 0) {
      const values = columns.map((column) => fields[column]);
      const assignments = columns.map((column, index) => `${column} = $${index + 2}`);
      values.unshift(roomId);
      await client.query(
        `UPDATE rooms SET ${assignments.join(', ')}, updated_at = now() WHERE id = $1`,
        values,
      );
    }
    if (Array.isArray(body?.photos)) await replacePhotos(client, roomId, cleanPhotos(body.photos));
    return roomPlusPhotos(client, roomId);
  });
}

export async function uploadRoomEgrn(user, roomId, file, body = {}) {
  if (!file) throw new HttpError(400, 'Прикрепите файл выписки ЕГРН');
  return withTx(async (client) => {
    const current = await client.query('SELECT * FROM rooms WHERE id = $1 FOR UPDATE', [roomId]);
    if (current.rows.length === 0) {
      deleteEgrnFile(file.filename);
      throw new HttpError(404, 'Помещение не найдено');
    }
    const room = current.rows[0];
    if (!isSiteAdmin(user)) {
      await requireOwner(client, room.organization_id, user, 'Только владелец может загружать выписку ЕГРН');
    }
    const confirmed = body.notApartmentConfirmed === undefined
      ? true
      : String(body.notApartmentConfirmed) === 'true' || body.notApartmentConfirmed === true;
    if (!confirmed) {
      deleteEgrnFile(file.filename);
      throw new HttpError(400, 'Подтвердите, что объект не является квартирой');
    }
    if (room.egrn_storage_key) deleteEgrnFile(room.egrn_storage_key);

    const orgResult = await client.query('SELECT trusted FROM organizations WHERE id = $1', [room.organization_id]);
    const orgTrusted = Boolean(orgResult.rows[0]?.trusted);
    // ЕГРН больше не публикует объявление сам — нужна модерация, если организация не доверенная.
    const publicationStatus = room.visibility === 'PUBLIC'
      ? (orgTrusted ? 'APPROVED' : 'PENDING_REVIEW')
      : room.publication_status;

    await client.query(
      `UPDATE rooms
       SET egrn_storage_key = $2,
           egrn_file_name = $3,
           egrn_uploaded_at = now(),
           not_apartment_confirmed = true,
           publication_status = $4,
           status = CASE WHEN $5 THEN 'ACTIVE' ELSE 'INACTIVE' END,
           publication_note = NULL,
           updated_at = now()
       WHERE id = $1`,
      [
        roomId,
        file.filename,
        file.originalname || file.filename,
        publicationStatus,
        room.visibility === 'PUBLIC' && orgTrusted,
      ],
    );
    return roomPlusPhotos(client, roomId);
  });
}

export async function getRoomEgrnFile(user, roomId) {
  const current = await pool.query('SELECT * FROM rooms WHERE id = $1', [roomId]);
  if (current.rows.length === 0) throw new HttpError(404, 'Помещение не найдено');
  const room = current.rows[0];
  if (user.role !== 'GLOBAL_ADMIN') {
    const memberResult = await pool.query(
      `SELECT * FROM organization_members WHERE organization_id = $1 AND user_id = $2`,
      [room.organization_id, user.id],
    );
    if (!isManager(memberResult.rows[0] || null)) throw new HttpError(403, 'Нет доступа к выписке ЕГРН');
  }
  if (!room.egrn_storage_key) throw new HttpError(404, 'Выписка ЕГРН ещё не загружена');
  const filePath = egrnPath(room.egrn_storage_key);
  if (!fs.existsSync(filePath)) throw new HttpError(404, 'Файл выписки не найден');
  return {
    filePath,
    fileName: room.egrn_file_name || path.basename(filePath),
  };
}

export async function reviewPublication(user, roomId, body = {}) {
  requireAdmin(user);
  const decision = String(body?.decision || '').toUpperCase();
  if (!['APPROVE', 'REJECT'].includes(decision)) {
    throw new HttpError(400, 'Укажите решение: APPROVE или REJECT');
  }
  const note = String(body?.note || '').trim();
  if (note.length > 2000) throw new HttpError(400, 'Комментарий слишком длинный');

  return withTx(async (client) => {
    const current = await client.query('SELECT * FROM rooms WHERE id = $1 FOR UPDATE', [roomId]);
    if (current.rows.length === 0) throw new HttpError(404, 'Помещение не найдено');
    const room = current.rows[0];
    if (room.visibility !== 'PUBLIC') throw new HttpError(400, 'Модерация нужна только для публичных объявлений');
    if (decision === 'APPROVE') {
      if (!room.not_apartment_confirmed) {
        throw new HttpError(400, 'Организация ещё не подтвердила, что объект не квартира');
      }
      if (!room.egrn_storage_key) {
        const org = await client.query('SELECT trusted FROM organizations WHERE id = $1', [room.organization_id]);
        if (!org.rows[0]?.trusted) {
          throw new HttpError(400, 'Нет выписки ЕГРН — нельзя одобрить публикацию');
        }
      }
      await client.query(
        `UPDATE rooms
         SET publication_status = 'APPROVED',
             status = 'ACTIVE',
             publication_note = $2,
             reviewed_at = now(),
             reviewed_by = $3,
             updated_at = now()
         WHERE id = $1`,
        [roomId, note || null, user.id],
      );
    } else {
      await client.query(
        `UPDATE rooms
         SET publication_status = 'REJECTED',
             status = 'INACTIVE',
             publication_note = $2,
             reviewed_at = now(),
             reviewed_by = $3,
             updated_at = now()
         WHERE id = $1`,
        [roomId, note || 'Отклонено администратором', user.id],
      );
    }
    return roomPlusPhotos(client, roomId);
  });
}

export async function setOrgTrusted(user, orgId, body = {}) {
  requireAdmin(user);
  const trusted = Boolean(body?.trusted);
  return withTx(async (client) => {
    const current = await client.query('SELECT * FROM organizations WHERE id = $1 FOR UPDATE', [orgId]);
    if (current.rows.length === 0) throw new HttpError(404, 'Организация не найдена');
    const updated = await client.query(
      `UPDATE organizations
       SET trusted = $2,
           trusted_at = CASE WHEN $2 THEN now() ELSE NULL END,
           trusted_by = CASE WHEN $2 THEN $3 ELSE NULL END,
           updated_at = now()
       WHERE id = $1
       RETURNING *`,
      [orgId, trusted, user.id],
    );
    return mapOrganization(updated.rows[0]);
  });
}

async function lockBooking(client, bookingId) {
  const result = await client.query('SELECT * FROM bookings WHERE id = $1 FOR UPDATE', [bookingId]);
  if (result.rows.length === 0) throw new HttpError(404, 'Заявка не найдена');
  return result.rows[0];
}

async function roomOf(client, roomId) {
  const result = await client.query('SELECT * FROM rooms WHERE id = $1', [roomId]);
  if (result.rows.length === 0) throw new HttpError(404, 'Помещение не найдено');
  return result.rows[0];
}

async function assertBookable(client, user, room) {
  if (room.visibility === 'PUBLIC') return;
  const member = await membership(client, room.organization_id, user.id);
  if (!member || member.status !== 'ACTIVE') throw new HttpError(403, 'У вас нет доступа к этому помещению');
}

export async function createBooking(user, body) {
  const startsAt = parseDate(body?.startsAt, 'начала');
  const endsAt = parseDate(body?.endsAt, 'окончания');
  if (startsAt >= endsAt) throw new HttpError(400, 'Дата окончания должна быть позже даты начала');
  if (startsAt.getTime() < Date.now()) throw new HttpError(400, 'Нельзя забронировать на прошедшее время');
  const comment = String(body?.comment || '').trim();
  if (comment.length > 2000) throw new HttpError(400, 'Комментарий не должен быть длиннее 2000 символов');

  return withTx(async (client) => {
    const locked = await client.query('SELECT * FROM rooms WHERE id = $1 FOR UPDATE', [String(body?.roomId || '')]);
    if (locked.rows.length === 0) throw new HttpError(404, 'Помещение не найдено');
    const room = locked.rows[0];
    if (room.status !== 'ACTIVE') throw new HttpError(400, 'Помещение недоступно для бронирования');
    await assertBookable(client, user, room);
    assertHours(room, startsAt, endsAt);

    const conflicts = await client.query(
      `SELECT id FROM bookings
       WHERE room_id = $1
         AND status IN (${activeStatuses})
         AND starts_at < $2
         AND ends_at > $3`,
      [room.id, endsAt, startsAt],
    );
    if (conflicts.rows.length > 0) {
      throw new HttpError(400, `Выбранное время пересекается с ${conflicts.rows.length} существующим(и) бронированием(ями). Пожалуйста, выберите другое время.`);
    }

    const basePrice = Math.round(calculatePrice(room, startsAt, endsAt) * 100) / 100;
    const member = await membership(client, room.organization_id, user.id);
    const org = await client.query('SELECT employee_discount_percent FROM organizations WHERE id = $1', [room.organization_id]);
    let discountPercent = 0;
    if (member && member.status === 'ACTIVE') {
      discountPercent = Number(org.rows[0]?.employee_discount_percent || 0);
      if (!Number.isFinite(discountPercent) || discountPercent < 0) discountPercent = 0;
      if (discountPercent > 100) discountPercent = 100;
    }
    const total = Math.round(basePrice * (1 - discountPercent / 100) * 100) / 100;
    const inserted = await client.query(
      `INSERT INTO bookings (
        id, room_id, user_id, organization_id, starts_at, ends_at, status, payment_status,
        total_price, original_price, discount_percent, comment
      ) VALUES ($1,$2,$3,$4,$5,$6,'PENDING',$7,$8,$9,$10,$11)
      RETURNING *`,
      [
        crypto.randomUUID(), room.id, user.id, room.organization_id, startsAt, endsAt,
        total > 0 ? 'PENDING' : 'NOT_REQUIRED', total, basePrice, discountPercent, comment || null,
      ],
    );
    const booking = inserted.rows[0];
    await notifyOrgAdmins(
      client, booking, user, room, 'BOOKING_CREATED', 'Новая заявка на аренду',
      `${user.name} отправил(а) заявку ${bookingLabel(room, booking)}.`,
    );
    return mapBooking(booking, true);
  });
}

async function loadManagedBooking(client, user, bookingId) {
  const booking = await lockBooking(client, bookingId);
  await requireManager(client, booking.organization_id, user, 'У вас нет прав на управление этой заявкой');
  return booking;
}

async function setBooking(client, booking, patch) {
  const columns = Object.keys(patch);
  const values = columns.map((column) => patch[column]);
  const assignments = columns.map((column, index) => `${column} = $${index + 2}`);
  values.unshift(booking.id);
  const updated = await client.query(
    `UPDATE bookings SET ${assignments.join(', ')}, updated_at = now() WHERE id = $1 RETURNING *`,
    values,
  );
  return updated.rows[0];
}

export async function confirmBooking(user, bookingId) {
  return withTx(async (client) => {
    const booking = await loadManagedBooking(client, user, bookingId);
    if (booking.status !== 'PENDING') statusError(booking.status);
    const updated = await setBooking(client, booking, { status: 'CONFIRMED' });
    const room = await roomOf(client, booking.room_id);
    const paymentNote = Number(booking.total_price) > 0 ? ' Инструкцию по оплате организация пришлёт отдельно.' : '';
    await notify(client, booking.user_id, 'BOOKING_CONFIRMED', 'Заявка подтверждена', `Организация подтвердила вашу заявку ${bookingLabel(room, booking)}.${paymentNote}`, booking.id);
    return mapBooking(updated, true);
  });
}

export async function rejectBooking(user, bookingId, body) {
  const reason = String(body?.reason || '').trim();
  if (reason.length > 1000) throw new HttpError(400, 'Причина слишком длинная');
  return withTx(async (client) => {
    const booking = await loadManagedBooking(client, user, bookingId);
    if (booking.status !== 'PENDING') statusError(booking.status);
    const updated = await setBooking(client, booking, { status: 'REJECTED', rejection_reason: reason || null });
    const room = await roomOf(client, booking.room_id);
    await notify(
      client, booking.user_id, 'BOOKING_REJECTED', 'Заявка отклонена',
      `Организация отклонила вашу заявку ${bookingLabel(room, booking)}.${reason ? ` Причина: ${reason}` : ''}`,
      booking.id,
    );
    return mapBooking(updated, true);
  });
}

export async function requestPayment(user, bookingId, body) {
  const method = oneOf(body?.paymentMethod, PAYMENT_METHODS, 'Выберите способ оплаты');
  const instructions = String(body?.instructions || '').trim();
  if (!instructions) throw new HttpError(400, 'Напишите инструкцию по оплате, чтобы арендатор знал, как оплатить');
  if (instructions.length > 2000) throw new HttpError(400, 'Инструкция слишком длинная');
  return withTx(async (client) => {
    const booking = await loadManagedBooking(client, user, bookingId);
    if (booking.status !== 'PENDING' && booking.status !== 'CONFIRMED') statusError(booking.status);
    if (Number(booking.total_price) <= 0) throw new HttpError(400, 'Заявка бесплатная — оплата не требуется');
    const updated = await setBooking(client, booking, {
      status: 'AWAITING_PAYMENT',
      payment_status: 'AWAITING',
      payment_method: method,
      payment_instructions: instructions,
    });
    const room = await roomOf(client, booking.room_id);
    await notify(
      client, booking.user_id, 'BOOKING_AWAITING_PAYMENT', 'Ожидается оплата',
      `Заявка ${bookingLabel(room, booking)} подтверждена. Сумма: ${formatPrice(booking.total_price)}. Способ оплаты: ${PAYMENT_METHOD_LABELS[method]}. ${instructions}`,
      booking.id,
    );
    return mapBooking(updated, true);
  });
}

export async function markPaid(user, bookingId, body) {
  const method = oneOf(body?.paymentMethod, PAYMENT_METHODS, 'Выберите способ оплаты');
  return withTx(async (client) => {
    const booking = await loadManagedBooking(client, user, bookingId);
    if (booking.status !== 'CONFIRMED' && booking.status !== 'AWAITING_PAYMENT') statusError(booking.status);
    if (Number(booking.total_price) <= 0) throw new HttpError(400, 'Заявка бесплатная — оплата не требуется');
    const updated = await setBooking(client, booking, {
      status: 'PAID',
      payment_status: 'PAID',
      payment_method: method,
    });
    const room = await roomOf(client, booking.room_id);
    await notify(client, booking.user_id, 'BOOKING_PAID', 'Оплата подтверждена', `Организация получила оплату по заявке ${bookingLabel(room, booking)}.`, booking.id);
    return mapBooking(updated, true);
  });
}

export async function completeBooking(user, bookingId) {
  return withTx(async (client) => {
    const booking = await loadManagedBooking(client, user, bookingId);
    const canComplete = booking.status === 'PAID' || (booking.status === 'CONFIRMED' && booking.payment_status === 'NOT_REQUIRED');
    if (!canComplete) statusError(booking.status);
    const updated = await setBooking(client, booking, { status: 'COMPLETED' });
    return mapBooking(updated, true);
  });
}

export async function cancelByOrg(user, bookingId) {
  return withTx(async (client) => {
    const booking = await loadManagedBooking(client, user, bookingId);
    if (!ACTIVE_BOOKING_STATUSES.includes(booking.status)) statusError(booking.status);
    const updated = await setBooking(client, booking, { status: 'CANCELLED' });
    const room = await roomOf(client, booking.room_id);
    await notify(client, booking.user_id, 'BOOKING_CANCELLED', 'Заявка отменена', `Организация отменила вашу заявку ${bookingLabel(room, booking)}.`, booking.id);
    return mapBooking(updated, true);
  });
}

export async function cancelByUser(user, bookingId) {
  return withTx(async (client) => {
    const booking = await lockBooking(client, bookingId);
    if (booking.user_id !== user.id) throw new HttpError(403, 'Можно отменить только свою заявку');
    if (!USER_CANCELLABLE_STATUSES.includes(booking.status)) statusError(booking.status);
    const updated = await setBooking(client, booking, { status: 'CANCELLED' });
    const room = await roomOf(client, booking.room_id);
    await notifyOrgAdmins(
      client, booking, user, room, 'BOOKING_CANCELLED', 'Заявка отменена арендатором',
      `${user.name} отменил(а) заявку ${bookingLabel(room, booking)}.`,
    );
    return mapBooking(updated, true);
  });
}

export async function createReview(user, body) {
  const rating = Math.round(Number(body?.rating));
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new HttpError(400, 'Оценка должна быть от 1 до 5 звёзд');
  const text = String(body?.text || '').trim();
  if (text.length > 1000) throw new HttpError(400, 'Отзыв не должен быть длиннее 1000 символов');
  const bookingId = String(body?.bookingId || '');
  const roomId = String(body?.roomId || '');

  return withTx(async (client) => {
    const booking = await lockBooking(client, bookingId);
    if (booking.user_id !== user.id || booking.room_id !== roomId) throw new HttpError(404, 'Заявка не найдена');
    const used = booking.status === 'COMPLETED' || (booking.status === 'PAID' && new Date(booking.ends_at).getTime() <= Date.now());
    if (!used) throw new HttpError(400, 'Отзыв можно оставить только после пользования помещением');
    const existing = await client.query('SELECT id FROM reviews WHERE booking_id = $1', [booking.id]);
    if (existing.rows.length > 0) throw new HttpError(400, 'Вы уже оставили отзыв по этой аренде');
    const inserted = await client.query(
      `INSERT INTO reviews (id, room_id, user_id, booking_id, rating, text)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [crypto.randomUUID(), booking.room_id, user.id, booking.id, rating, text],
    );
    const row = inserted.rows[0];
    return {
      id: row.id,
      roomId: row.room_id,
      userId: row.user_id,
      bookingId: row.booking_id,
      rating: row.rating,
      text: row.text,
      createdAt: new Date(row.created_at).toISOString(),
    };
  });
}

export async function markNotificationRead(user, notificationId) {
  const result = await pool.query(
    `UPDATE notifications SET read_at = COALESCE(read_at, now()) WHERE id = $1 AND user_id = $2 RETURNING id`,
    [notificationId, user.id],
  );
  if (result.rows.length === 0) throw new HttpError(404, 'Уведомление не найдено');
}

async function assertChatAccess(client, user, booking) {
  if (booking.user_id === user.id) return { side: 'client' };
  if (isSiteAdmin(user)) return { side: 'org', member: { role: 'SITE_ADMIN', status: 'ACTIVE' } };
  const member = await membership(client, booking.organization_id, user.id);
  if (isManager(member)) return { side: 'org', member };
  throw new HttpError(403, 'Нет доступа к переписке по этой заявке');
}

export async function hideReview(user, reviewId, body = {}) {
  requireAdmin(user);
  const hidden = body?.hidden !== false && body?.hidden !== 'false';
  const result = await pool.query(
    `UPDATE reviews SET hidden = $2 WHERE id = $1 RETURNING id, room_id, user_id, booking_id, rating, text, hidden, created_at`,
    [reviewId, hidden],
  );
  if (result.rows.length === 0) throw new HttpError(404, 'Отзыв не найден');
  const row = result.rows[0];
  return {
    id: row.id,
    roomId: row.room_id,
    userId: row.user_id,
    bookingId: row.booking_id,
    rating: row.rating,
    text: row.text,
    hidden: Boolean(row.hidden),
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export async function deleteReview(user, reviewId) {
  requireAdmin(user);
  const result = await pool.query('DELETE FROM reviews WHERE id = $1 RETURNING id', [reviewId]);
  if (result.rows.length === 0) throw new HttpError(404, 'Отзыв не найден');
}

export async function setUserBlocked(user, targetUserId, body = {}) {
  requireAdmin(user);
  const blocked = body?.blocked !== false && body?.blocked !== 'false';
  if (targetUserId === user.id) throw new HttpError(400, 'Нельзя заблокировать собственный аккаунт');
  const target = await pool.query('SELECT id, role FROM users WHERE id = $1', [targetUserId]);
  if (target.rows.length === 0) throw new HttpError(404, 'Пользователь не найден');
  if (target.rows[0].role === 'GLOBAL_ADMIN') {
    throw new HttpError(400, 'Нельзя заблокировать администратора площадки');
  }
  const updated = await pool.query(
    `UPDATE users SET blocked = $2, updated_at = now() WHERE id = $1
     RETURNING id, email, name, phone, entity_type, role, blocked, created_at, updated_at`,
    [targetUserId, blocked],
  );
  if (blocked) {
    await pool.query('DELETE FROM sessions WHERE user_id = $1', [targetUserId]);
  }
  return updated.rows[0];
}

async function wipeBooking(client, bookingId) {
  await client.query('DELETE FROM notifications WHERE booking_id = $1', [bookingId]);
  await client.query('DELETE FROM booking_messages WHERE booking_id = $1', [bookingId]);
  await client.query('DELETE FROM reviews WHERE booking_id = $1', [bookingId]);
  const deleted = await client.query('DELETE FROM bookings WHERE id = $1 RETURNING id', [bookingId]);
  if (deleted.rows.length === 0) throw new HttpError(404, 'Заявка не найдена');
}

export async function deleteBooking(user, bookingId) {
  requireAdmin(user);
  await withTx(async (client) => {
    await wipeBooking(client, bookingId);
  });
}

export async function deleteNotification(user, notificationId) {
  requireAdmin(user);
  const result = await pool.query('DELETE FROM notifications WHERE id = $1 RETURNING id', [notificationId]);
  if (result.rows.length === 0) throw new HttpError(404, 'Уведомление не найдено');
}

export async function deleteUser(user, targetUserId) {
  requireAdmin(user);
  if (targetUserId === user.id) throw new HttpError(400, 'Нельзя удалить собственный аккаунт');

  const egrnKeys = [];
  await withTx(async (client) => {
    const target = await client.query('SELECT id, role FROM users WHERE id = $1 FOR UPDATE', [targetUserId]);
    if (target.rows.length === 0) throw new HttpError(404, 'Пользователь не найден');
    if (target.rows[0].role === 'GLOBAL_ADMIN') {
      throw new HttpError(400, 'Нельзя удалить администратора площадки');
    }

    const ownedOrgs = await client.query('SELECT id FROM organizations WHERE owner_id = $1', [targetUserId]);
    for (const org of ownedOrgs.rows) {
      const rooms = await client.query('SELECT id, egrn_storage_key FROM rooms WHERE organization_id = $1', [org.id]);
      for (const room of rooms.rows) {
        const wiped = await wipeRoom(client, room.id);
        if (wiped.egrn_storage_key) egrnKeys.push(wiped.egrn_storage_key);
      }
      const bookingIds = await client.query('SELECT id FROM bookings WHERE organization_id = $1', [org.id]);
      for (const row of bookingIds.rows) await wipeBooking(client, row.id);
      await client.query('DELETE FROM organization_members WHERE organization_id = $1', [org.id]);
      await client.query('DELETE FROM organizations WHERE id = $1', [org.id]);
    }

    const userBookings = await client.query('SELECT id FROM bookings WHERE user_id = $1', [targetUserId]);
    for (const row of userBookings.rows) await wipeBooking(client, row.id);

    await client.query('UPDATE bookings SET chat_claimed_by = NULL, chat_claimed_at = NULL WHERE chat_claimed_by = $1', [targetUserId]);
    await client.query('DELETE FROM organization_members WHERE user_id = $1', [targetUserId]);
    await client.query('DELETE FROM auth_challenges WHERE user_id = $1', [targetUserId]);
    await client.query('DELETE FROM sessions WHERE user_id = $1', [targetUserId]);
    await client.query('DELETE FROM notifications WHERE user_id = $1', [targetUserId]);
    await client.query('DELETE FROM reviews WHERE user_id = $1', [targetUserId]);
    await client.query('DELETE FROM booking_messages WHERE sender_id = $1', [targetUserId]);
    await client.query('DELETE FROM users WHERE id = $1', [targetUserId]);
  });

  for (const key of egrnKeys) deleteEgrnFile(key);
}

export async function postBookingMessage(user, bookingId, body) {
  const text = String(body?.body || '').trim();
  if (!text) throw new HttpError(400, 'Введите сообщение');
  if (text.length > 2000) throw new HttpError(400, 'Сообщение слишком длинное');

  return withTx(async (client) => {
    const booking = await lockBooking(client, bookingId);
    const access = await assertChatAccess(client, user, booking);
    const room = await roomOf(client, booking.room_id);
    const inserted = await client.query(
      `INSERT INTO booking_messages (id, booking_id, sender_id, body)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [crypto.randomUUID(), booking.id, user.id, text],
    );
    const message = mapBookingMessage(inserted.rows[0]);

    if (access.side === 'client') {
      await notifyOrgAdmins(
        client, booking, user, room, 'BOOKING_MESSAGE', 'Сообщение по заявке',
        `${user.name}: ${text.slice(0, 120)}`,
        { respectChatClaim: true },
      );
    } else if (booking.user_id !== user.id) {
      await notify(
        client, booking.user_id, 'BOOKING_MESSAGE', 'Ответ по заявке',
        `${user.name}: ${text.slice(0, 120)}`,
        booking.id,
      );
    }
    return message;
  });
}

export async function claimBookingChat(user, bookingId, body = {}) {
  const claim = body?.claim !== false && body?.claim !== 'false';
  return withTx(async (client) => {
    const booking = await lockBooking(client, bookingId);
    await requireManager(client, booking.organization_id, user, 'Только администратор организации может вести чат');
    const room = await roomOf(client, booking.room_id);

    if (claim) {
      if (booking.chat_claimed_by && booking.chat_claimed_by !== user.id) {
        throw new HttpError(400, 'Чат уже взят в работу другим администратором');
      }
      const updated = await setBooking(client, booking, {
        chat_claimed_by: user.id,
        chat_claimed_at: new Date().toISOString(),
      });
      return mapBooking(updated, true);
    }

    const updated = await setBooking(client, booking, {
      chat_claimed_by: null,
      chat_claimed_at: null,
    });
    await notifyOrgAdmins(
      client, updated, user, room, 'BOOKING_CHAT_OPEN', 'Чат снова открыт',
      `${user.name} снял(а) статус «в работе» по заявке ${bookingLabel(room, booking)}. Требуется ответ.`,
    );
    return mapBooking(updated, true);
  });
}

/** Дешёвая метка актуальности данных — клиент сравнивает и тянет snapshot только при изменении. */
export async function getDataRevision() {
  const result = await pool.query(`
    SELECT EXTRACT(EPOCH FROM GREATEST(
      COALESCE((SELECT MAX(updated_at) FROM bookings), TIMESTAMPTZ 'epoch'),
      COALESCE((SELECT MAX(created_at) FROM bookings), TIMESTAMPTZ 'epoch'),
      COALESCE((SELECT MAX(updated_at) FROM rooms), TIMESTAMPTZ 'epoch'),
      COALESCE((SELECT MAX(updated_at) FROM organizations), TIMESTAMPTZ 'epoch'),
      COALESCE((SELECT MAX(updated_at) FROM organization_members), TIMESTAMPTZ 'epoch'),
      COALESCE((SELECT MAX(created_at) FROM booking_messages), TIMESTAMPTZ 'epoch'),
      COALESCE((SELECT MAX(created_at) FROM notifications), TIMESTAMPTZ 'epoch'),
      COALESCE((SELECT MAX(created_at) FROM reviews), TIMESTAMPTZ 'epoch')
    ))::bigint AS rev
  `);
  return String(result.rows[0]?.rev || '0');
}

/** Лёгкая подгрузка новых сообщений чата без полного snapshot. */
export async function listBookingMessages(user, bookingId, after) {
  const bookingResult = await pool.query('SELECT * FROM bookings WHERE id = $1', [bookingId]);
  if (bookingResult.rows.length === 0) throw new HttpError(404, 'Заявка не найдена');
  const booking = bookingResult.rows[0];
  await assertChatAccess(pool, user, booking);

  const params = [bookingId];
  let sql = `SELECT * FROM booking_messages WHERE booking_id = $1`;
  if (after) {
    const date = new Date(after);
    if (!Number.isNaN(date.getTime())) {
      params.push(date.toISOString());
      sql += ` AND created_at > $2`;
    }
  }
  sql += ' ORDER BY created_at ASC LIMIT 200';
  const messages = await pool.query(sql, params);
  return {
    messages: messages.rows.map(mapBookingMessage),
    booking: mapBooking(booking, true),
  };
}

async function wipeRoom(client, roomId) {
  const room = await client.query(
    'SELECT id, egrn_storage_key FROM rooms WHERE id = $1 FOR UPDATE',
    [roomId],
  );
  if (room.rows.length === 0) throw new HttpError(404, 'Помещение не найдено');
  const bookingIds = await client.query('SELECT id FROM bookings WHERE room_id = $1', [roomId]);
  const ids = bookingIds.rows.map((row) => row.id);
  if (ids.length > 0) {
    await client.query('DELETE FROM notifications WHERE booking_id = ANY($1::text[])', [ids]);
    await client.query('DELETE FROM booking_messages WHERE booking_id = ANY($1::text[])', [ids]);
    await client.query('DELETE FROM reviews WHERE booking_id = ANY($1::text[])', [ids]);
    await client.query('DELETE FROM bookings WHERE id = ANY($1::text[])', [ids]);
  }
  await client.query('DELETE FROM reviews WHERE room_id = $1', [roomId]);
  await client.query('DELETE FROM room_photos WHERE room_id = $1', [roomId]);
  await client.query('DELETE FROM rooms WHERE id = $1', [roomId]);
  return room.rows[0];
}

export async function deleteRoom(user, roomId) {
  const removed = await withTx(async (client) => {
    const room = await client.query('SELECT * FROM rooms WHERE id = $1', [roomId]);
    if (room.rows.length === 0) throw new HttpError(404, 'Помещение не найдено');
    await requireManager(client, room.rows[0].organization_id, user, 'Недостаточно прав для удаления помещения');
    return wipeRoom(client, roomId);
  });
  deleteEgrnFile(removed.egrn_storage_key);
}

export async function deleteOrganization(user, orgId) {
  const egrnKeys = [];
  await withTx(async (client) => {
    const org = await client.query('SELECT * FROM organizations WHERE id = $1 FOR UPDATE', [orgId]);
    if (org.rows.length === 0) throw new HttpError(404, 'Организация не найдена');
    await requireOwner(client, orgId, user, 'Удалить организацию может только владелец');

    const rooms = await client.query('SELECT id, egrn_storage_key FROM rooms WHERE organization_id = $1', [orgId]);
    for (const room of rooms.rows) {
      const wiped = await wipeRoom(client, room.id);
      if (wiped.egrn_storage_key) egrnKeys.push(wiped.egrn_storage_key);
    }

    const bookingIds = await client.query('SELECT id FROM bookings WHERE organization_id = $1', [orgId]);
    const ids = bookingIds.rows.map((row) => row.id);
    if (ids.length > 0) {
      await client.query('DELETE FROM notifications WHERE booking_id = ANY($1::text[])', [ids]);
      await client.query('DELETE FROM booking_messages WHERE booking_id = ANY($1::text[])', [ids]);
      await client.query('DELETE FROM reviews WHERE booking_id = ANY($1::text[])', [ids]);
      await client.query('DELETE FROM bookings WHERE id = ANY($1::text[])', [ids]);
    }

    await client.query('DELETE FROM organization_members WHERE organization_id = $1', [orgId]);
    await client.query('DELETE FROM organizations WHERE id = $1', [orgId]);
  });
  for (const key of egrnKeys) deleteEgrnFile(key);
}
