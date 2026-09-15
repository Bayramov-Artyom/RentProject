import type { Room, Booking, RentType } from '../types';
import { getBookingsByRoom, createBooking as dbCreateBooking, createNotification, getOrgById } from './db';

export function checkAvailability(roomId: string, startsAt: Date, endsAt: Date, excludeBookingId?: string): { available: boolean; conflicts: Booking[] } {
  const bookings = getBookingsByRoom(roomId);
  const activeStatuses = ['PENDING', 'CONFIRMED', 'AWAITING_PAYMENT', 'PAID'];
  
  const conflicts = bookings.filter(b => {
    if (excludeBookingId && b.id === excludeBookingId) return false;
    if (!activeStatuses.includes(b.status)) return false;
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

export function createNewBooking(input: {
  roomId: string;
  userId: string;
  organizationId: string;
  startsAt: string;
  endsAt: string;
  comment?: string;
  totalPrice: number;
}): { success: boolean; error?: string; booking?: Booking } {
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
    organizationId: input.organizationId,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    status: 'PENDING',
    paymentStatus,
    totalPrice: input.totalPrice,
    comment: input.comment,
  });

  // Create notification for org owner
  const org = getOrgById(input.organizationId);
  if (org) {
    createNotification({
      userId: org.ownerId,
      type: 'BOOKING_CREATED',
      title: 'Новая заявка на бронирование',
      message: `Получена новая заявка на бронирование помещения.`,
    });
  }

  return { success: true, booking };
}

export function getOccupiedDays(roomId: string, year: number, month: number): Set<number> {
  const bookings = getBookingsByRoom(roomId);
  const activeStatuses = ['PENDING', 'CONFIRMED', 'AWAITING_PAYMENT', 'PAID'];
  const occupiedDays = new Set<number>();

  bookings.forEach(b => {
    if (!activeStatuses.includes(b.status)) return;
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
