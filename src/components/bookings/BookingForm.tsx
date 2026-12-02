import React from 'react';
import type { Room, User } from '../../types';
import { userPrice, checkAvailability, durationValue, rentUnit } from '../../lib/booking';
import { maxHourlyDurationHours, timeSlots } from '../../lib/hours';
import { formatPrice, toDateInputValue } from '../../lib/utils';
import { Button } from '../ui';
import { Calendar, Clock, Send } from 'lucide-react';

interface BookingFormProps {
  room: Room;
  user?: User | null;
  startDate: string;
  onStartDateChange: (date: string) => void;
  onSubmit: (data: { startsAt: string; endsAt: Date; comment: string; totalPrice: number }) => void;
  loading?: boolean;
}

export function BookingForm({ room, user = null, startDate, onStartDateChange, onSubmit, loading }: BookingFormProps) {
  const now = new Date();
  const openTime = room.openTime || '09:00';
  const closeTime = room.closeTime || '21:00';
  const slots = timeSlots(openTime, closeTime);

  const [startTime, setStartTime] = React.useState(slots[0] || openTime);
  const [duration, setDuration] = React.useState(room.rentType === 'HOURLY' ? Math.min(2, maxHourlyDurationHours(openTime, closeTime, slots[0] || openTime)) : 1);
  const [comment, setComment] = React.useState('');
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (!slots.includes(startTime) && slots.length > 0) {
      setStartTime(slots[0]);
    }
  }, [room.id, openTime, closeTime]); // eslint-disable-line react-hooks/exhaustive-deps

  const startsAt = new Date(`${startDate}T${startTime}:00`);
  let endsAt: Date;
  switch (room.rentType) {
    case 'HOURLY': endsAt = new Date(startsAt.getTime() + duration * 60 * 60 * 1000); break;
    case 'DAILY': endsAt = new Date(startsAt.getTime() + duration * 24 * 60 * 60 * 1000); break;
    case 'WEEKLY': endsAt = new Date(startsAt.getTime() + duration * 7 * 24 * 60 * 60 * 1000); break;
    case 'MONTHLY': endsAt = new Date(startsAt); endsAt.setMonth(endsAt.getMonth() + duration); break;
    default: endsAt = new Date(startsAt.getTime() + 60 * 60 * 1000);
  }

  const { basePrice, totalPrice, discountPercent } = userPrice(user, room, startsAt, endsAt);
  const durCount = durationValue(room.rentType, startsAt, endsAt);
  const unit = rentUnit(room.rentType);
  const maxHours = maxHourlyDurationHours(openTime, closeTime, startTime);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (startsAt < new Date()) { setError('Нельзя забронировать на прошедшее время'); return; }
    if (startsAt >= endsAt) { setError('Дата окончания должна быть позже даты начала'); return; }
    if (room.rentType === 'HOURLY') {
      const endMinutes = endsAt.getHours() * 60 + endsAt.getMinutes();
      const closeMinutes = Number(closeTime.slice(0, 2)) * 60 + Number(closeTime.slice(3, 5));
      if (endsAt.toDateString() !== startsAt.toDateString() || endMinutes > closeMinutes) {
        setError(`Бронирование должно укладываться в часы работы ${openTime}–${closeTime}`);
        return;
      }
    }
    const { available } = checkAvailability(room.id, startsAt, endsAt);
    if (!available) { setError('Выбранное время занято. Выберите другое время.'); return; }
    onSubmit({ startsAt: startsAt.toISOString(), endsAt, comment, totalPrice });
  };

  const durationOptions = () => {
    const opts = [];
    const max = room.rentType === 'HOURLY'
      ? maxHours
      : room.rentType === 'DAILY' ? 30 : room.rentType === 'WEEKLY' ? 12 : 12;
    for (let i = 1; i <= max; i++) opts.push(i);
    return opts;
  };

  const pluralize = (n: number, word: string) => {
    if (word === 'час') return n === 1 ? 'час' : n < 5 ? 'часа' : 'часов';
    if (word === 'день') return n === 1 ? 'день' : n < 5 ? 'дня' : 'дней';
    if (word === 'неделя') return n === 1 ? 'неделя' : n < 5 ? 'недели' : 'недель';
    if (word === 'месяц') return n === 1 ? 'месяц' : n < 5 ? 'месяца' : 'месяцев';
    return word;
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-[#e8e4dc] shadow-xl shadow-[#0f1729]/5 overflow-hidden">
      <div className="bg-[var(--btn-bg)] text-[var(--btn-fg)] border-b border-[var(--btn-border)] p-5">
        <h3 className="font-bold flex items-center gap-2">
          <Calendar className="w-5 h-5 text-[#d4a853]" />
          Бронирование
        </h3>
        <p className="text-xs opacity-60 mt-1">Часы работы: {openTime}–{closeTime}</p>
      </div>

      <div className="p-5 space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748b] mb-1.5">Дата начала</label>
          <input
            type="date"
            value={startDate}
            min={toDateInputValue(now)}
            onChange={e => onStartDateChange(e.target.value)}
            className="w-full px-4 py-2.5 bg-[#faf8f3] border border-[#e8e4dc] rounded-lg text-sm focus:outline-none focus:border-[#d4a853] focus:ring-2 focus:ring-[#d4a853]/10 transition-all"
          />
        </div>

        {(room.rentType === 'HOURLY' || room.rentType === 'DAILY') && (
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748b] mb-1.5 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Время начала
            </label>
            <select
              value={startTime}
              onChange={e => {
                setStartTime(e.target.value);
                if (room.rentType === 'HOURLY') {
                  const max = maxHourlyDurationHours(openTime, closeTime, e.target.value);
                  setDuration((d) => Math.min(d, max));
                }
              }}
              className="w-full px-4 py-2.5 bg-[#faf8f3] border border-[#e8e4dc] rounded-lg text-sm focus:outline-none focus:border-[#d4a853] focus:ring-2 focus:ring-[#d4a853]/10 transition-all"
            >
              {slots.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748b] mb-1.5">
            Длительность
          </label>
          <select
            value={duration}
            onChange={e => setDuration(Number(e.target.value))}
            className="w-full px-4 py-2.5 bg-[#faf8f3] border border-[#e8e4dc] rounded-lg text-sm focus:outline-none focus:border-[#d4a853] focus:ring-2 focus:ring-[#d4a853]/10 transition-all"
          >
            {durationOptions().map(d => (
              <option key={d} value={d}>{d} {pluralize(d, unit)}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748b] mb-1.5">Комментарий</label>
          <textarea
            value={comment}
            onChange={e => setComment(e.target.value)}
            rows={2}
            placeholder="Опишите цель бронирования..."
            className="w-full px-4 py-2.5 bg-[#faf8f3] border border-[#e8e4dc] rounded-lg text-sm focus:outline-none focus:border-[#d4a853] focus:ring-2 focus:ring-[#d4a853]/10 transition-all resize-none"
          />
        </div>

        <div className="bg-[var(--surface-soft)] rounded-xl p-4 border border-[#e8e4dc]">
          <div className="flex justify-between items-center">
            <div>
              <div className="text-xs text-[#64748b] mb-0.5">Итого</div>
              <div className="text-xs text-[#94a3b8]">
                {durCount} {pluralize(durCount, unit)} × {formatPrice(room.pricePerHour || room.pricePerDay || room.pricePerWeek || room.pricePerMonth || 0)}
              </div>
              {discountPercent > 0 && (
                <div className="text-xs text-emerald-700 mt-1">
                  Скидка сотрудника {discountPercent}%
                  {basePrice !== totalPrice && <> · было {formatPrice(basePrice)}</>}
                </div>
              )}
            </div>
            <div className="text-2xl font-bold text-[#0f1729]">
              {totalPrice === 0 ? <span className="text-emerald-600 text-lg">Бесплатно</span> : formatPrice(totalPrice)}
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-lg text-sm animate-fade-in">
            {error}
          </div>
        )}

        <Button type="submit" size="lg" className="w-full btn-gold" disabled={loading}>
          {loading ? 'Отправка...' : (
            <>Отправить заявку <Send className="w-4 h-4 ml-1.5" /></>
          )}
        </Button>
      </div>
    </form>
  );
}
