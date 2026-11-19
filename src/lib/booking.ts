import type { Room, Booking, BookingStatus, NotificationType, PaymentMethod, RentType, User } from '../types';
import { BOOKING_STATUS_LABELS, PAYMENT_METHOD_LABELS } from '../types';
import {
  getBookingsByRoom, getBookingById, getRoomById, getUserById, getMembersByOrg,
  createBooking as dbCreateBooking, updateBooking, createNotification,
} from './db';
import { canManageOrg } from './permissions';
import { formatDate, formatPrice } from './utils';

// Заявки в этих статусах занимают помещение.
export const ACTIVE_BOOKING_STATUSES: BookingStatus[] = ['PENDING', 'CONFIRMED', 'AWAITING_PAYMENT', 'PAID'];
export const USER_CANCELLABLE_STATUSES: BookingStatus[] = ['PENDING', 'CONFIRMED', 'AWAITING_PAYMENT'];

export function isBookingActive(booking: Booking): boolean {
  return ACTIVE_BOOKING_STATUSES.includes(booking.status);
}

export function checkAvailability(roomId: string, startsAt: Date, endsAt: Date, excludeBookingId?: string): { available: boolean; conflicts: Booking[] } {
  const bookings = getBookingsByRoom(roomId);
  
  const conflicts = bookings.filter(b => {
    if (excludeBookingId && b.id === excludeBookingId) return false;
    if (!isBookingActive(b)) return false;
    const bStart = new Date(b.startsAt);
    const bEnd = new Date(b.endsAt);
    // Overlap: new starts before existing ends AND new ends after existing starts
    return startsAt < bEnd && endsAt > bStart;
  });

  return { available: conflicts.length === 0, conflicts };
}

export function calculatePrice(room: Room, startsAt: Date, endsAt: Date): number {
  const durationMs = endsAt.getTime() - startsAt.getTime();
  
  switch (room.rentType) {
    case 'HOURLY': {
      const hours = Math.ceil(durationMs / (1000 * 60 * 60));
      return (room.pricePerHour || 0) * hours;
    }
    case 'DAILY': {
      const days = Math.ceil(durationMs / (1000 * 60 * 60 * 24));
      return (room.pricePerDay || 0) * days;
    }
    case 'WEEKLY': {
      const weeks = Math.ceil(durationMs / (1000 * 60 * 60 * 24 * 7));
      return (room.pricePerWeek || 0) * weeks;
    }
    case 'MONTHLY': {
      const months = Math.ceil(durationMs / (1000 * 60 * 60 * 24 * 30));
      return (room.pricePerMonth || 0) * months;
    }
    default:
      return 0;
  }
}

export function getRentUnit(rentType: RentType): string {
  const units: Record<RentType, string> = {
    HOURLY: 'час',
    DAILY: 'день',
    WEEKLY: 'неделя',
    MONTHLY: 'месяц',
  };
  return units[rentType];
}

export function getDurationValue(rentType: RentType, startsAt: Date, endsAt: Date): number {
  const durationMs = endsAt.getTime() - startsAt.getTime();
  switch (rentType) {
    case 'HOURLY': return Math.ceil(durationMs / (1000 * 60 * 60));
    case 'DAILY': return Math.ceil(durationMs / (1000 * 60 * 60 * 24));
    case 'WEEKLY': return Math.ceil(durationMs / (1000 * 60 * 60 * 24 * 7));
    case 'MONTHLY': return Math.ceil(durationMs / (1000 * 60 * 60 * 24 * 30));
  }
}

function bookingLabel(booking: Booking): string {
  const room = getRoomById(booking.roomId);
  return `«${room?.name || 'Помещение'}» на ${formatDate(booking.startsAt)}`;
}

function notifyRenter(booking: Booking, type: NotificationType, title: string, message: string): void {
  createNotification({ userId: booking.userId, type, title, message });
}

function notifyOrgManagers(booking: Booking, type: NotificationType, title: string, message: string): void {
  getMembersByOrg(booking.organizationId)
    .filter(m => m.status === 'ACTIVE' && (m.role === 'OWNER' || m.role === 'ADMIN') && m.userId !== booking.userId)
    .forEach(m => createNotification({ userId: m.userId, type, title, message }));
}

export type ActionResult = { success: boolean; error?: string };

function getManagedBooking(user: User | null, bookingId: string): { booking?: Booking; error?: string } {
  const booking = getBookingById(bookingId);
  if (!booking) return { error: 'Заявка не найдена' };
  if (!canManageOrg(user, booking.organizationId).canManage) {
    return { error: 'У вас нет прав на управление этой заявкой' };
  }
  return { booking };
}

function statusError(booking: Booking): ActionResult {
  return { success: false, error: `Действие недоступно для заявки в статусе «${BOOKING_STATUS_LABELS[booking.status]}»` };
}

export function confirmBooking(user: User | null, bookingId: string): ActionResult {
  const { booking, error } = getManagedBooking(user, bookingId);
  if (!booking) return { success: false, error };
  if (booking.status !== 'PENDING') return statusError(booking);

  updateBooking(booking.id, { status: 'CONFIRMED' });
  const paymentNote = booking.totalPrice > 0 ? ' Инструкцию по оплате организация пришлёт отдельно.' : '';
  notifyRenter(booking, 'BOOKING_CONFIRMED', 'Заявка подтверждена', `Организация подтвердила вашу заявку ${bookingLabel(booking)}.${paymentNote}`);
  return { success: true };
}

export function rejectBooking(user: User | null, bookingId: string, reason: string): ActionResult {
  const { booking, error } = getManagedBooking(user, bookingId);
  if (!booking) return { success: false, error };
  if (booking.status !== 'PENDING') return statusError(booking);

  const rejectionReason = reason.trim() || undefined;
  updateBooking(booking.id, { status: 'REJECTED', rejectionReason });
  notifyRenter(booking, 'BOOKING_REJECTED', 'Заявка отклонена',
    `Организация отклонила вашу заявку ${bookingLabel(booking)}.${rejectionReason ? ` Причина: ${rejectionReason}` : ''}`);
  return { success: true };
}

// Можно вызвать и для новой заявки — тогда она сразу подтверждается с запросом оплаты.
export function requestPayment(user: User | null, bookingId: string, paymentMethod: PaymentMethod, instructions: string): ActionResult {
  const { booking, error } = getManagedBooking(user, bookingId);
  if (!booking) return { success: false, error };
  if (booking.status !== 'PENDING' && booking.status !== 'CONFIRMED') return statusError(booking);
  if (booking.totalPrice <= 0) return { success: false, error: 'Заявка бесплатная — оплата не требуется' };

  const paymentInstructions = instructions.trim();
  if (!paymentInstructions) {
    return { success: false, error: 'Напишите инструкцию по оплате, чтобы арендатор знал, как оплатить' };
  }

  updateBooking(booking.id, { status: 'AWAITING_PAYMENT', paymentStatus: 'AWAITING', paymentMethod, paymentInstructions });
  notifyRenter(booking, 'BOOKING_AWAITING_PAYMENT', 'Ожидается оплата',
    `Заявка ${bookingLabel(booking)} подтверждена. Сумма: ${formatPrice(booking.totalPrice)}. Способ оплаты: ${PAYMENT_METHOD_LABELS[paymentMethod]}. ${paymentInstructions}`);
  return { success: true };
}

export function markBookingPaid(user: User | null, bookingId: string, paymentMethod: PaymentMethod): ActionResult {
  const { booking, error } = getManagedBooking(user, bookingId);
  if (!booking) return { success: false, error };
  if (booking.status !== 'CONFIRMED' && booking.status !== 'AWAITING_PAYMENT') return statusError(booking);
  if (booking.totalPrice <= 0) return { success: false, error: 'Заявка бесплатная — оплата не требуется' };

  updateBooking(booking.id, { status: 'PAID', paymentStatus: 'PAID', paymentMethod });
  notifyRenter(booking, 'BOOKING_PAID', 'Оплата подтверждена', `Организация получила оплату по заявке ${bookingLabel(booking)}.`);
  return { success: true };
}

export function canCompleteBooking(booking: Booking): boolean {
  return booking.status === 'PAID' || (booking.status === 'CONFIRMED' && booking.paymentStatus === 'NOT_REQUIRED');
}

export function completeBooking(user: User | null, bookingId: string): ActionResult {
  const { booking, error } = getManagedBooking(user, bookingId);
  if (!booking) return { success: false, error };
  if (!canCompleteBooking(booking)) return statusError(booking);

  updateBooking(booking.id, { status: 'COMPLETED' });
  return { success: true };
}

export function cancelBookingByOrg(user: User | null, bookingId: string): ActionResult {
  const { booking, error } = getManagedBooking(user, bookingId);
  if (!booking) return { success: false, error };
  if (!isBookingActive(booking)) return statusError(booking);

  updateBooking(booking.id, { status: 'CANCELLED' });
  notifyRenter(booking, 'BOOKING_CANCELLED', 'Заявка отменена', `Организация отменила вашу заявку ${bookingLabel(booking)}.`);
  return { success: true };
}

export function cancelBookingByUser(user: User | null, bookingId: string): ActionResult {
  const booking = getBookingById(bookingId);
  if (!booking) return { success: false, error: 'Заявка не найдена' };
  if (!user || booking.userId !== user.id) return { success: false, error: 'Можно отменить только свою заявку' };
  if (!USER_CANCELLABLE_STATUSES.includes(booking.status)) return statusError(booking);

  updateBooking(booking.id, { status: 'CANCELLED' });
  notifyOrgManagers(booking, 'BOOKING_CANCELLED', 'Заявка отменена арендатором', `${user.name} отменил(а) заявку ${bookingLabel(booking)}.`);
  return { success: true };
}

export function createNewBooking(input: {
  roomId: string;
  userId: string;
  startsAt: string;
  endsAt: string;
  comment?: string;
  totalPrice: number;
}): { success: boolean; error?: string; booking?: Booking } {
  const room = getRoomById(input.roomId);
  if (!room) {
    return { success: false, error: 'Помещение не найдено' };
  }

  const startsAt = new Date(input.startsAt);
  const endsAt = new Date(input.endsAt);

  // Check availability
  const { available, conflicts } = checkAvailability(input.roomId, startsAt, endsAt);
  if (!available) {
    return { success: false, error: `Выбранное время пересекается с ${conflicts.length} существующим(и) бронированием(ями). Пожалуйста, выберите другое время.` };
  }

  // Validate dates
  if (startsAt >= endsAt) {
    return { success: false, error: 'Дата окончания должна быть позже даты начала' };
  }
  if (startsAt < new Date()) {
    return { success: false, error: 'Нельзя забронировать на прошедшее время' };
  }

  // Determine payment status
  const paymentStatus = input.totalPrice > 0 ? 'PENDING' : 'NOT_REQUIRED';

  const booking = dbCreateBooking({
    roomId: input.roomId,
    userId: input.userId,
    organizationId: room.organizationId,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    status: 'PENDING',
    paymentStatus,
    totalPrice: input.totalPrice,
    comment: input.comment,
  });

  const renterName = getUserById(input.userId)?.name || 'Пользователь';
  notifyOrgManagers(booking, 'BOOKING_CREATED', 'Новая заявка на аренду', `${renterName} отправил(а) заявку ${bookingLabel(booking)}.`);

  return { success: true, booking };
}

export function getOccupiedDays(roomId: string, year: number, month: number): Set<number> {
  const bookings = getBookingsByRoom(roomId);
  const occupiedDays = new Set<number>();

  bookings.forEach(b => {
    if (!isBookingActive(b)) return;
    const start = new Date(b.startsAt);
    const end = new Date(b.endsAt);
    
    // Check if booking overlaps with the given month
    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0);
    
    if (start <= monthEnd && end >= monthStart) {
      // Mark all days in this month that are covered by this booking
      const current = new Date(Math.max(start.getTime(), monthStart.getTime()));
      while (current <= new Date(Math.min(end.getTime(), monthEnd.getTime()))) {
        occupiedDays.add(current.getDate());
        current.setDate(current.getDate() + 1);
      }
    }
  });

  return occupiedDays;
}
