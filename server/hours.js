import { HttpError } from './db.js';

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function normalizeTime(value, label) {
  const raw = String(value || '').trim();
  if (!TIME_RE.test(raw)) throw new HttpError(400, `Укажите ${label} в формате ЧЧ:ММ`);
  return raw;
}

export function minutesOf(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + m;
}

export function formatMinutes(total) {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Слоты начала с шагом 30 минут внутри [open, close). */
export function timeSlots(openTime, closeTime, stepMinutes = 30) {
  const open = minutesOf(openTime);
  const close = minutesOf(closeTime);
  if (close <= open) return [];
  const slots = [];
  for (let t = open; t < close; t += stepMinutes) {
    slots.push(formatMinutes(t));
  }
  return slots;
}

export function assertHours(room, startsAt, endsAt) {
  const open = room.open_time || room.openTime || '09:00';
  const close = room.close_time || room.closeTime || '21:00';
  const openMin = minutesOf(open);
  const closeMin = minutesOf(close);
  if (closeMin <= openMin) {
    throw new HttpError(400, 'Некорректные часы работы помещения');
  }

  const startMin = startsAt.getHours() * 60 + startsAt.getMinutes();
  const endMin = endsAt.getHours() * 60 + endsAt.getMinutes();
  const sameDay = startsAt.toDateString() === endsAt.toDateString();

  if (startMin < openMin) {
    throw new HttpError(400, `Бронирование доступно с ${open}`);
  }

  // Почасовая аренда должна укладываться в часы работы одного дня.
  if ((room.rent_type || room.rentType) === 'HOURLY') {
    if (!sameDay) {
      throw new HttpError(400, `Почасовая аренда возможна только в пределах одного дня (${open}–${close})`);
    }
    if (endMin > closeMin || (endMin === 0 && endsAt > startsAt)) {
      throw new HttpError(400, `Бронирование должно заканчиваться не позже ${close}`);
    }
    if (endsAt <= startsAt) {
      throw new HttpError(400, 'Дата окончания должна быть позже даты начала');
    }
  }
}
