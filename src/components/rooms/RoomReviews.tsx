import React from 'react';
import type { User } from '../../types';
import { REVIEW_SORT_LABELS, type ReviewSort } from '../../types';
import { getReviewsByRoom, getUserById } from '../../lib/db';
import {
  canLeaveReview,
  createRoomReview,
  getReviewableBookings,
  getRoomRating,
  sortReviews,
} from '../../lib/reviews';
import { formatDateShort } from '../../lib/utils';
import { Button, Select, Textarea } from '../ui';
import { StarRating } from './StarRating';
import { MessageSquarePlus } from 'lucide-react';

interface RoomReviewsProps {
  roomId: string;
  user: User | null;
}

export function RoomReviews({ roomId, user }: RoomReviewsProps) {
  const [sort, setSort] = React.useState<ReviewSort>('newest');
  const [rating, setRating] = React.useState(0);
  const [text, setText] = React.useState('');
  const [error, setError] = React.useState('');
  const [showForm, setShowForm] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [, setRefresh] = React.useState(0);

  const reviews = sortReviews(getReviewsByRoom(roomId), sort);
  const { average, count } = getRoomRating(roomId);
  const canReview = canLeaveReview(user, roomId);
  const reviewable = user ? getReviewableBookings(user.id, roomId) : [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || reviewable.length === 0 || saving) return;
    setError('');
    setSaving(true);
    void createRoomReview({
      roomId,
      userId: user.id,
      bookingId: reviewable[0].id,
      rating,
      text,
    }).then((result) => {
      if (!result.success) { setError(result.error || 'Не удалось сохранить отзыв'); setSaving(false); return; }
      setRating(0);
      setText('');
      setShowForm(false);
      setSaving(false);
      setRefresh(r => r + 1);
    });
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
        <div>
          <div className="accent-line mb-3" />
          <h3 className="text-lg font-bold text-[#0f1729] mb-2">Отзывы</h3>
          {count > 0 ? (
            <div className="flex items-center gap-3">
              <StarRating value={average} size="md" showValue />
              <span className="text-sm text-[#64748b]">
                {count} {count === 1 ? 'отзыв' : count < 5 ? 'отзыва' : 'отзывов'}
              </span>
            </div>
          ) : (
            <p className="text-sm text-[#94a3b8]">Пока нет отзывов</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {count > 0 && (
            <div className="w-48">
              <Select
                options={Object.entries(REVIEW_SORT_LABELS).map(([value, label]) => ({ value, label }))}
                value={sort}
                onChange={e => setSort(e.target.value as ReviewSort)}
              />
            </div>
          )}
          {canReview && !showForm && (
            <Button variant="gold" size="sm" onClick={() => setShowForm(true)}>
              <MessageSquarePlus className="w-4 h-4 mr-1.5" /> Оставить отзыв
            </Button>
          )}
        </div>
      </div>

      {showForm && canReview && (
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-[#e8e4dc] p-5 mb-5 shadow-sm">
          <p className="text-sm text-[#475569] mb-4">
            Оценка доступна после пользования помещением. Отзыв будет привязан к вашей последней завершённой аренде.
          </p>
          <div className="mb-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#64748b] mb-2">Оценка</div>
            <StarRating value={rating} onChange={setRating} size="lg" />
          </div>
          <Textarea
            label="Текст отзыва (необязательно)"
            value={text}
            onChange={e => setText(e.target.value)}
            rows={3}
            placeholder="Расскажите, как прошло бронирование..."
          />
          {error && <div className="mt-3 text-sm text-rose-600 bg-rose-50 border border-rose-100 p-2.5 rounded-lg">{error}</div>}
          <div className="flex gap-3 justify-end mt-4">
            <Button type="button" variant="secondary" onClick={() => { setShowForm(false); setError(''); }}>Отмена</Button>
            <Button type="submit" variant="gold" disabled={saving}>{saving ? 'Отправка...' : 'Отправить отзыв'}</Button>
          </div>
        </form>
      )}

      {!user && (
        <p className="text-sm text-[#94a3b8] mb-4">Войдите, чтобы оставить отзыв после аренды</p>
      )}
      {user && !canReview && count === 0 && (
        <p className="text-sm text-[#94a3b8] mb-4">Отзыв можно оставить после завершения аренды этого помещения</p>
      )}

      <div className="space-y-3">
        {reviews.map(review => {
          const author = getUserById(review.userId);
          return (
            <div key={review.id} className="bg-white rounded-xl border border-[#e8e4dc] p-4">
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#1e3a5f] to-[#0f1729] flex items-center justify-center text-white text-xs font-bold">
                    {(author?.name || '?').charAt(0)}
                  </div>
                  <div>
                    <div className="font-semibold text-sm text-[#0f1729]">{author?.name || 'Пользователь'}</div>
                    <div className="text-xs text-[#94a3b8]">{formatDateShort(review.createdAt)}</div>
                  </div>
                </div>
                <StarRating value={review.rating} size="sm" />
              </div>
              {review.text && (
                <p className="text-sm text-[#475569] leading-relaxed whitespace-pre-line">{review.text}</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
