import type { Booking, Review, ReviewRating, ReviewSort, User } from '../types';
import {
  apiRequest,
  getBookingsByUser,
  getReviewByBooking,
  getReviewsByRoom,
} from './db';

// Аренда состоялась: заявка завершена или оплачена и срок уже прошёл.
export function isBookingUsed(booking: Booking): boolean {
  if (booking.status === 'COMPLETED') return true;
  if (booking.status === 'PAID' && new Date(booking.endsAt) <= new Date()) return true;
  return false;
}

export function getReviewableBookings(userId: string, roomId: string): Booking[] {
  return getBookingsByUser(userId)
    .filter(b => b.roomId === roomId && isBookingUsed(b) && !getReviewByBooking(b.id))
    .sort((a, b) => new Date(b.endsAt).getTime() - new Date(a.endsAt).getTime());
}

export function canLeaveReview(user: User | null, roomId: string): boolean {
  if (!user) return false;
  return getReviewableBookings(user.id, roomId).length > 0;
}

export function getRoomRating(roomId: string): { average: number; count: number } {
  const reviews = getReviewsByRoom(roomId);
  if (reviews.length === 0) return { average: 0, count: 0 };
  const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
  return { average: Math.round((sum / reviews.length) * 10) / 10, count: reviews.length };
}

export function sortReviews(reviews: Review[], sort: ReviewSort): Review[] {
  const list = [...reviews];
  switch (sort) {
    case 'highest':
      return list.sort((a, b) => b.rating - a.rating || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    case 'lowest':
      return list.sort((a, b) => a.rating - b.rating || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    case 'newest':
    default:
      return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
}

export async function createRoomReview(input: {
  roomId: string;
  userId: string;
  bookingId: string;
  rating: number;
  text: string;
}): Promise<{ success: boolean; error?: string; review?: Review }> {
  const booking = getBookingsByUser(input.userId).find(b => b.id === input.bookingId);
  if (!booking || booking.roomId !== input.roomId || booking.userId !== input.userId) {
    return { success: false, error: 'Заявка не найдена' };
  }
  if (!isBookingUsed(booking)) {
    return { success: false, error: 'Отзыв можно оставить только после пользования помещением' };
  }
  if (getReviewByBooking(booking.id)) {
    return { success: false, error: 'Вы уже оставили отзыв по этой аренде' };
  }

  const rating = Math.round(input.rating) as ReviewRating;
  if (rating < 1 || rating > 5) {
    return { success: false, error: 'Оценка должна быть от 1 до 5 звёзд' };
  }

  const text = input.text.trim();
  if (text.length > 1000) {
    return { success: false, error: 'Отзыв не должен быть длиннее 1000 символов' };
  }

  try {
    const data = await apiRequest('/api/reviews', {
      method: 'POST',
      body: JSON.stringify({
        roomId: input.roomId,
        bookingId: input.bookingId,
        rating,
        text,
      }),
    }, 'write');
    return { success: true, review: data.review };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Не удалось сохранить отзыв' };
  }
}
