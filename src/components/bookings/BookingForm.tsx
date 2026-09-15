import React from 'react';
import type { Room } from '../../types';
import { calculatePrice, checkAvailability, getDurationValue, getRentUnit } from '../../lib/booking';
import { formatPrice } from '../../lib/utils';
import { Button, Input } from '../ui';
import { Calendar, Clock } from 'lucide-react';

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
    case 'HOURLY':
      endsAt = new Date(startsAt.getTime() + duration * 60 * 60 * 1000);
      break;
    case 'DAILY':
      endsAt = new Date(startsAt.getTime() + duration * 24 * 60 * 60 * 1000);
      break;
    case 'WEEKLY':
      endsAt = new Date(startsAt.getTime() + duration * 7 * 24 * 60 * 60 * 1000);
      break;
    case 'MONTHLY':
      endsAt = new Date(startsAt);
      endsAt.setMonth(endsAt.getMonth() + duration);
      break;
    default:
      endsAt = new Date(startsAt.getTime() + 60 * 60 * 1000);
  }

  const totalPrice = calculatePrice(room, startsAt, endsAt);
  const durationValue = getDurationValue(room.rentType, startsAt, endsAt);
  const unit = getRentUnit(room.rentType);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (startsAt < new Date()) {
      setError('Нельзя забронировать на прошедшее время');
      return;
    }
    if (startsAt >= endsAt) {
      setError('Дата окончания должна быть позже даты начала');
      return;
    }

    const { available } = checkAvailability(room.id, startsAt, endsAt);
    if (!available) {
      setError('Выбранное время занято. Пожалуйста, выберите другое время.');
      return;
    }

    onSubmit({
      startsAt: startsAt.toISOString(),
      endsAt,
      comment,
      totalPrice,
    });
  };

  const durationOptions = () => {
    const opts = [];
    const max = room.rentType === 'HOURLY' ? 12 : room.rentType === 'DAILY' ? 30 : room.rentType === 'WEEKLY' ? 12 : 12;
    for (let i = 1; i <= max; i++) {
      opts.push(i);
    }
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

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="bg-indigo-50 rounded-xl p-4 border border-indigo-100">
        <h3 className="font-semibold text-indigo-900 mb-3 flex items-center gap-2">
          <Calendar className="w-5 h-5" />
          Бронирование
        </h3>
        
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Дата начала</label>
            <input
              type="date"
              value={startDate}
              min={now.toISOString().split('T')[0]}
              onChange={e => setStartDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>

          {room.rentType === 'HOURLY' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
                <Clock className="w-4 h-4" /> Время начала
              </label>
              <select
                value={startTime}
                onChange={e => setStartTime(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500"
              >
                {timeOptions().map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Длительность ({unit})
            </label>
            <select
              value={duration}
              onChange={e => setDuration(Number(e.target.value))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500"
            >
              {durationOptions().map(d => (
                <option key={d} value={d}>{d} {unit}{d > 1 && d < 5 ? 'а' : d >= 5 ? 'ов' : ''}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Комментарий (необязательно)</label>
            <textarea
              value={comment}
              onChange={e => setComment(e.target.value)}
              rows={2}
              placeholder="Опишите цель бронирования..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 resize-none"
            />
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-indigo-200">
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-600">
              {durationValue} {unit} × {formatPrice(room.pricePerHour || room.pricePerDay || room.pricePerWeek || room.pricePerMonth || 0)}
            </span>
            <span className="text-xl font-bold text-indigo-700">{formatPrice(totalPrice)}</span>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      <Button type="submit" size="lg" className="w-full" disabled={loading}>
        {loading ? 'Отправка...' : 'Отправить заявку'}
      </Button>
    </form>
  );
}
