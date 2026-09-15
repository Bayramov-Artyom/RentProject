import React from 'react';
import type { Room } from '../../types';
import { calculatePrice, checkAvailability, getDurationValue, getRentUnit } from '../../lib/booking';
import { formatPrice } from '../../lib/utils';
import { Button } from '../ui';
import { Calendar, Clock, Send } from 'lucide-react';

interface BookingFormProps {
  room: Room;
  onSubmit: (data: { startsAt: string; endsAt: Date; comment: string; totalPrice: number }) => void;
  loading?: boolean;
}

export function BookingForm({ room, onSubmit, loading }: BookingFormProps) {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(10, 0, 0, 0);

  const [startDate, setStartDate] = React.useState(tomorrow.toISOString().split('T')[0]);
  const [startTime, setStartTime] = React.useState('10:00');
  const [duration, setDuration] = React.useState(room.rentType === 'HOURLY' ? 2 : 1);
  const [comment, setComment] = React.useState('');
  const [error, setError] = React.useState('');

  const startsAt = new Date(`${startDate}T${startTime}:00`);
  let endsAt: Date;
  switch (room.rentType) {
    case 'HOURLY': endsAt = new Date(startsAt.getTime() + duration * 60 * 60 * 1000); break;
    case 'DAILY': endsAt = new Date(startsAt.getTime() + duration * 24 * 60 * 60 * 1000); break;
    case 'WEEKLY': endsAt = new Date(startsAt.getTime() + duration * 7 * 24 * 60 * 60 * 1000); break;
    case 'MONTHLY': endsAt = new Date(startsAt); endsAt.setMonth(endsAt.getMonth() + duration); break;
    default: endsAt = new Date(startsAt.getTime() + 60 * 60 * 1000);
  }

  const totalPrice = calculatePrice(room, startsAt, endsAt);
  const durationValue = getDurationValue(room.rentType, startsAt, endsAt);
  const unit = getRentUnit(room.rentType);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (startsAt < new Date()) { setError('Нельзя забронировать на прошедшее время'); return; }
    if (startsAt >= endsAt) { setError('Дата окончания должна быть позже даты начала'); return; }
    const { available } = checkAvailability(room.id, startsAt, endsAt);
    if (!available) { setError('Выбранное время занято. Выберите другое время.'); return; }
    onSubmit({ startsAt: startsAt.toISOString(), endsAt, comment, totalPrice });
  };

  const durationOptions = () => {
    const opts = [];
    const max = room.rentType === 'HOURLY' ? 12 : room.rentType === 'DAILY' ? 30 : room.rentType === 'WEEKLY' ? 12 : 12;
    for (let i = 1; i <= max; i++) opts.push(i);
    return opts;
  };

  const timeOptions = () => {
    const opts = [];
    for (let h = 8; h <= 22; h++) {
      opts.push(`${h.toString().padStart(2, '0')}:00`);
      opts.push(`${h.toString().padStart(2, '0')}:30`);
    }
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
      {/* Header */}
      <div className="bg-gradient-to-br from-[#0f1729] to-[#1e3a5f] p-5 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-[#d4a853]/10 rounded-full blur-2xl" />
        <h3 className="font-bold text-white flex items-center gap-2 relative">
          <Calendar className="w-5 h-5 text-[#d4a853]" />
          Бронирование
        </h3>
        <p className="text-xs text-white/50 mt-1 relative">Выберите дату и время</p>
      </div>

      <div className="p-5 space-y-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748b] mb-1.5">Дата начала</label>
          <input
            type="date"
            value={startDate}
            min={now.toISOString().split('T')[0]}
            onChange={e => setStartDate(e.target.value)}
            className="w-full px-4 py-2.5 bg-[#faf8f3] border border-[#e8e4dc] rounded-lg text-sm focus:outline-none focus:border-[#d4a853] focus:ring-2 focus:ring-[#d4a853]/10 transition-all"
          />
        </div>

        {room.rentType === 'HOURLY' && (
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748b] mb-1.5 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Время начала
            </label>
            <select
              value={startTime}
              onChange={e => setStartTime(e.target.value)}
              className="w-full px-4 py-2.5 bg-[#faf8f3] border border-[#e8e4dc] rounded-lg text-sm focus:outline-none focus:border-[#d4a853] focus:ring-2 focus:ring-[#d4a853]/10 transition-all"
            >
              {timeOptions().map(t => <option key={t} value={t}>{t}</option>)}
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

        {/* Price */}
        <div className="bg-gradient-to-br from-[#faf8f3] to-[#f4f1ea] rounded-xl p-4 border border-[#e8e4dc]">
          <div className="flex justify-between items-center">
            <div>
              <div className="text-xs text-[#64748b] mb-0.5">Итого</div>
              <div className="text-xs text-[#94a3b8]">
                {durationValue} {pluralize(durationValue, unit)} × {formatPrice(room.pricePerHour || room.pricePerDay || room.pricePerWeek || room.pricePerMonth || 0)}
              </div>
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
          {loading ? (
            'Отправка...'
          ) : (
            <>Отправить заявку <Send className="w-4 h-4 ml-1.5" /></>
          )}
        </Button>
      </div>
    </form>
  );
}
