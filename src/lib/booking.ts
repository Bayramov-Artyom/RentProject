import type { Booking, BookingStatus, PaymentMethod, RentType, Room, User } from '../types';
import { apiRequest, getBookingsByRoom } from './db';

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

export type ActionResult = { success: boolean; error?: string };

async function postAction(path: string, body?: unknown): Promise<ActionResult> {
  try {
    await apiRequest(path, {
      method: 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    }, 'write');
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Ошибка сервера' };
  }
}

export function confirmBooking(_user: User | null, bookingId: string): Promise<ActionResult> {
  return postAction(`/api/bookings/${bookingId}/confirm`);
}

export function rejectBooking(_user: User | null, bookingId: string, reason: string): Promise<ActionResult> {
  return postAction(`/api/bookings/${bookingId}/reject`, { reason });
}

export function requestPayment(_user: User | null, bookingId: string, paymentMethod: PaymentMethod, instructions: string): Promise<ActionResult> {
  return postAction(`/api/bookings/${bookingId}/request-payment`, { paymentMethod, instructions });
}

export function markBookingPaid(_user: User | null, bookingId: string, paymentMethod: PaymentMethod): Promise<ActionResult> {
  return postAction(`/api/bookings/${bookingId}/mark-paid`, { paymentMethod });
}

export function canCompleteBooking(booking: Booking): boolean {
  return booking.status === 'PAID' || (booking.status === 'CONFIRMED' && booking.paymentStatus === 'NOT_REQUIRED');
}

export function completeBooking(_user: User | null, bookingId: string): Promise<ActionResult> {
  return postAction(`/api/bookings/${bookingId}/complete`);
}

export function cancelBookingByOrg(_user: User | null, bookingId: string): Promise<ActionResult> {
  return postAction(`/api/bookings/${bookingId}/cancel-by-org`);
}

export function cancelBookingByUser(_user: User | null, bookingId: string): Promise<ActionResult> {
  return postAction(`/api/bookings/${bookingId}/cancel`);
}

export async function createNewBooking(input: {
  roomId: string;
  userId: string;
  startsAt: string;
  endsAt: string;
  comment?: string;
  totalPrice: number;
}): Promise<{ success: boolean; error?: string; booking?: Booking }> {
  try {
    const data = await apiRequest('/api/bookings', {
      method: 'POST',
      body: JSON.stringify({
        roomId: input.roomId,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        comment: input.comment,
      }),
    }, 'write');
    return { success: true, booking: data.booking };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Не удалось отправить заявку' };
  }
}

export function getOccupiedDays(roomId: string, year: number, month: number): Set<number> {
  const bookings = getBookingsByRoom(roomId);
  const occupiedDays = new Set<number>();

  bookings.forEach(b => {
    if (!isBookingActive(b)) return;
    const start = new Date(b.startsAt);
    const end = new Date(b.endsAt);

    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0);

    if (start <= monthEnd && end >= monthStart) {
      const current = new Date(Math.max(start.getTime(), monthStart.getTime()));
      while (current <= new Date(Math.min(end.getTime(), monthEnd.getTime()))) {
        occupiedDays.add(current.getDate());
        current.setDate(current.getDate() + 1);
      }
    }
  });

  return occupiedDays;
}
