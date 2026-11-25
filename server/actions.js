import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { HttpError, pool, withTx } from './db.js';
import { mapBooking, mapMember, mapOrganization, mapRoom } from './map.js';
import { generateSlug } from './slug.js';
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

async function notify(client, userId, type, title, message) {
  await client.query(
    `INSERT INTO notifications (id, user_id, type, title, message) VALUES ($1, $2, $3, $4, $5)`,
    [crypto.randomUUID(), userId, type, title, message],
  );
}

async function notifyManagers(client, booking, actor, room, type, title, message) {
  const managers = await client.query(
    `SELECT user_id FROM organization_members
     WHERE organization_id = $1 AND status = 'ACTIVE' AND role IN ('OWNER', 'ADMIN') AND user_id <> $2`,
    [booking.organization_id, actor.id],
  );
  for (const manager of managers.rows) {
    await notify(client, manager.user_id, type, title, message);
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

async function requireManager(client, orgId, user, message) {
  const member = await membership(client, orgId, user.id);
  if (!isManager(member)) throw new HttpError(403, message);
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

function cleanPhotos(list) {
  if (!Array.isArray(list)) throw new HttpError(400, 'Некорректный список фото');
  const urls = [];
  for (const item of list.slice(0, 8)) {
    const raw = typeof item === 'string' ? item : item?.url;
    const url = String(raw || '').trim();
    if (!url) continue;
    urls.push(cleanHttpUrl(url, 'Ссылка на фото должна начинаться с http:// или https://'));
  }
  return urls;
}

async function replacePhotos(client, roomId, urls) {
  await client.query('DELETE FROM room_photos WHERE room_id = $1', [roomId]);
  for (let index = 0; index < urls.length; index += 1) {
    await client.query(
      `INSERT INTO room_photos (id, room_id, url, sort_order) VALUES ($1, $2, $3, $4)`,
      [crypto.randomUUID(), roomId, urls[index], index],
    );
  }
}

async function roomWithPhotos(client, roomId) {
  const room = await client.query('SELECT * FROM rooms WHERE id = $1', [roomId]);
  const photos = await client.query('SELECT * FROM room_photos WHERE room_id = $1 ORDER BY sort_order, created_at', [roomId]);
  return mapRoom(room.rows[0], photos.rows);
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

export async function registerUser(body) {
  const name = String(body?.name || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();
  const password = String(body?.password || '');
  if (name.length < 2) throw new HttpError(400, 'Имя должно содержать минимум 2 символа');
  if (name.length > 100) throw new HttpError(400, 'Имя слишком длинное');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Укажите корректный email');
  if (password.length < 6) throw new HttpError(400, 'Пароль должен содержать минимум 6 символов');
  if (password.length > 200) throw new HttpError(400, 'Пароль слишком длинный');

  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rows.length > 0) throw new HttpError(400, 'Пользователь с таким email уже зарегистрирован');

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await pool.query(
    `INSERT INTO users (id, email, password_hash, name, role)
     VALUES ($1, $2, $3, $4, 'USER')
     RETURNING id, email, name, phone, role, created_at, updated_at`,
    [crypto.randomUUID(), email, passwordHash, name],
  );
  const token = await createSession(user.rows[0].id);
  return { token, user: user.rows[0] };
}

export async function loginUser(body) {
  const email = String(body?.email || '').trim().toLowerCase();
  const password = String(body?.password || '');
  if (!email || !password) throw new HttpError(400, 'Введите email и пароль');

  await pool.query('DELETE FROM sessions WHERE expires_at < now()');
  const result = await pool.query(
    `SELECT id, email, name, phone, role, created_at, updated_at, password_hash
     FROM users WHERE email = $1`,
    [email],
  );
  if (result.rows.length === 0) throw new HttpError(401, 'Пользователь с таким email не найден');
  const row = result.rows[0];
  const matches = await bcrypt.compare(password, row.password_hash);
  if (!matches) throw new HttpError(401, 'Неверный пароль');
  const token = await createSession(row.id);
  delete row.password_hash;
  return { token, user: row };
}

async function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  await pool.query(
    `INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, now() + interval '30 days')`,
    [token, userId],
  );
  return token;
}

export async function logoutUser(token) {
  if (token) await pool.query('DELETE FROM sessions WHERE token = $1', [token]);
}

export async function createOrganization(user, body) {
  const name = String(body?.name || '').trim();
  if (name.length < 2 || name.length > 200) {
    throw new HttpError(400, 'Название организации должно содержать минимум 2 символа');
  }
  const description = String(body?.description || '').trim();
  if (description.length > 5000) throw new HttpError(400, 'Описание слишком длинное');
  const logo = body?.logo ? cleanHttpUrl(body.logo, 'Ссылка на логотип должна начинаться с http:// или https://') : null;

  return withTx(async (client) => {
    const duplicate = await client.query('SELECT id FROM organizations WHERE lower(name) = lower($1)', [name]);
    if (duplicate.rows.length > 0) throw new HttpError(400, 'Организация с таким названием уже существует');
    const slug = await nextSlug(client, 'organizations', generateSlug(name) || 'org');
    const id = crypto.randomUUID();
    const inserted = await client.query(
      `INSERT INTO organizations (id, name, slug, description, logo, owner_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [id, name, slug, description || null, logo, user.id],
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
    const member = await membership(client, orgId, user.id);
    if (!member || member.status !== 'ACTIVE' || member.role !== 'OWNER') {
      throw new HttpError(403, 'Только владелец может изменять настройки');
    }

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

    const updated = await client.query(
      `UPDATE organizations
       SET name = $2, description = $3, logo = $4, updated_at = now()
       WHERE id = $1
       RETURNING *`,
      [orgId, name, description || null, logo],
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
    await requireManager(client, orgId, user, 'У вас нет прав на управление сотрудниками');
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
    const actor = await membership(client, target.organization_id, user.id);
    if (!actor || actor.status !== 'ACTIVE' || actor.role !== 'OWNER') {
      throw new HttpError(403, 'Только владелец может управлять сотрудниками');
    }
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
    const actor = await membership(client, target.organization_id, user.id);
    if (!actor || actor.status !== 'ACTIVE' || actor.role !== 'OWNER') {
      throw new HttpError(403, 'Только владелец может управлять сотрудниками');
    }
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
  if (!partial || body.minBookingDuration !== undefined) {
    const min = Number(body.minBookingDuration ?? 60);
    if (!Number.isInteger(min) || min < 15 || min > 100000) throw new HttpError(400, 'Укажите минимальное время аренды');
    fields.min_booking_duration = min;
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
  return withTx(async (client) => {
    await requireManager(client, orgId, user, 'У вас нет прав на управление помещениями');
    const slug = await nextSlug(client, 'rooms', String(body.slug || '').trim() || generateSlug(fields.name));
    const id = crypto.randomUUID();
    await client.query(
      `INSERT INTO rooms (
        id, organization_id, name, slug, description, address, city, capacity, area,
        room_type, visibility, rent_type, price_per_hour, price_per_day, price_per_week, price_per_month,
        currency, min_booking_duration, status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
      [
        id, orgId, fields.name, slug, fields.description, fields.address, fields.city, fields.capacity, fields.area,
        fields.room_type, fields.visibility, fields.rent_type,
        fields.price_per_hour, fields.price_per_day, fields.price_per_week, fields.price_per_month,
        fields.currency, fields.min_booking_duration, fields.status,
      ],
    );
    await replacePhotos(client, id, photos);
    return roomWithPhotos(client, id);
  });
}

export async function updateRoom(user, roomId, body) {
  return withTx(async (client) => {
    const current = await client.query('SELECT * FROM rooms WHERE id = $1 FOR UPDATE', [roomId]);
    if (current.rows.length === 0) throw new HttpError(404, 'Помещение не найдено');
    const room = current.rows[0];
    await requireManager(client, room.organization_id, user, 'У вас нет прав на управление помещениями');
    if (body?.organizationId && body.organizationId !== room.organization_id) {
      throw new HttpError(400, 'Нельзя перенести помещение в другую организацию');
    }

    const fields = roomFields(body || {}, { partial: true });
    if (body?.slug) {
      fields.slug = await nextSlug(client, 'rooms', generateSlug(body.slug) || room.slug, room.id);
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
    return roomWithPhotos(client, roomId);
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

async function assertCanBook(client, user, room) {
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
    await assertCanBook(client, user, room);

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

    const total = Math.round(calculatePrice(room, startsAt, endsAt) * 100) / 100;
    const inserted = await client.query(
      `INSERT INTO bookings (
        id, room_id, user_id, organization_id, starts_at, ends_at, status, payment_status, total_price, comment
      ) VALUES ($1,$2,$3,$4,$5,$6,'PENDING',$7,$8,$9)
      RETURNING *`,
      [
        crypto.randomUUID(), room.id, user.id, room.organization_id, startsAt, endsAt,
        total > 0 ? 'PENDING' : 'NOT_REQUIRED', total, comment || null,
      ],
    );
    const booking = inserted.rows[0];
    await notifyManagers(
      client, booking, user, room, 'BOOKING_CREATED', 'Новая заявка на аренду',
      `${user.name} отправил(а) заявку ${bookingLabel(room, booking)}.`,
    );
    return mapBooking(booking, true);
  });
}

async function managedBooking(client, user, bookingId) {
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
    const booking = await managedBooking(client, user, bookingId);
    if (booking.status !== 'PENDING') statusError(booking.status);
    const updated = await setBooking(client, booking, { status: 'CONFIRMED' });
    const room = await roomOf(client, booking.room_id);
    const paymentNote = Number(booking.total_price) > 0 ? ' Инструкцию по оплате организация пришлёт отдельно.' : '';
    await notify(client, booking.user_id, 'BOOKING_CONFIRMED', 'Заявка подтверждена', `Организация подтвердила вашу заявку ${bookingLabel(room, booking)}.${paymentNote}`);
    return mapBooking(updated, true);
  });
}

export async function rejectBooking(user, bookingId, body) {
  const reason = String(body?.reason || '').trim();
  if (reason.length > 1000) throw new HttpError(400, 'Причина слишком длинная');
  return withTx(async (client) => {
    const booking = await managedBooking(client, user, bookingId);
    if (booking.status !== 'PENDING') statusError(booking.status);
    const updated = await setBooking(client, booking, { status: 'REJECTED', rejection_reason: reason || null });
    const room = await roomOf(client, booking.room_id);
    await notify(
      client, booking.user_id, 'BOOKING_REJECTED', 'Заявка отклонена',
      `Организация отклонила вашу заявку ${bookingLabel(room, booking)}.${reason ? ` Причина: ${reason}` : ''}`,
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
    const booking = await managedBooking(client, user, bookingId);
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
    );
    return mapBooking(updated, true);
  });
}

export async function markPaid(user, bookingId, body) {
  const method = oneOf(body?.paymentMethod, PAYMENT_METHODS, 'Выберите способ оплаты');
  return withTx(async (client) => {
    const booking = await managedBooking(client, user, bookingId);
    if (booking.status !== 'CONFIRMED' && booking.status !== 'AWAITING_PAYMENT') statusError(booking.status);
    if (Number(booking.total_price) <= 0) throw new HttpError(400, 'Заявка бесплатная — оплата не требуется');
    const updated = await setBooking(client, booking, {
      status: 'PAID',
      payment_status: 'PAID',
      payment_method: method,
    });
    const room = await roomOf(client, booking.room_id);
    await notify(client, booking.user_id, 'BOOKING_PAID', 'Оплата подтверждена', `Организация получила оплату по заявке ${bookingLabel(room, booking)}.`);
    return mapBooking(updated, true);
  });
}

export async function completeBooking(user, bookingId) {
  return withTx(async (client) => {
    const booking = await managedBooking(client, user, bookingId);
    const canComplete = booking.status === 'PAID' || (booking.status === 'CONFIRMED' && booking.payment_status === 'NOT_REQUIRED');
    if (!canComplete) statusError(booking.status);
    const updated = await setBooking(client, booking, { status: 'COMPLETED' });
    return mapBooking(updated, true);
  });
}

export async function cancelByOrg(user, bookingId) {
  return withTx(async (client) => {
    const booking = await managedBooking(client, user, bookingId);
    if (!ACTIVE_BOOKING_STATUSES.includes(booking.status)) statusError(booking.status);
    const updated = await setBooking(client, booking, { status: 'CANCELLED' });
    const room = await roomOf(client, booking.room_id);
    await notify(client, booking.user_id, 'BOOKING_CANCELLED', 'Заявка отменена', `Организация отменила вашу заявку ${bookingLabel(room, booking)}.`);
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
    await notifyManagers(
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
