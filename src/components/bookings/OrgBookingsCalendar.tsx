import React from 'react';
import { Link } from 'react-router-dom';
import type { Booking, Room } from '../../types';
import { BOOKING_STATUS_LABELS } from '../../types';
import { cn, formatPrice, formatTime, toDateInputValue } from '../../lib/utils';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const MONTH_NAMES = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

const REVENUE_STATUSES = new Set(['PAID', 'COMPLETED', 'AWAITING_PAYMENT', 'CONFIRMED']);

interface OrgBookingsCalendarProps {
  bookings: Booking[];
  roomsById: Map<string, Room | undefined>;
}

function dayKey(date: Date): string {
  return toDateInputValue(date);
}

function overlapsDay(booking: Booking, day: Date): boolean {
  const start = new Date(booking.startsAt);
  const end = new Date(booking.endsAt);
  const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  const dayEnd = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
  return start < dayEnd && end > dayStart;
}

function revenueForDay(bookings: Booking[], day: Date): number {
  // Выручка дня: оплаченные/завершённые заявки, начавшиеся в этот день.
  const key = dayKey(day);
  return bookings
    .filter((booking) => {
      if (!REVENUE_STATUSES.has(booking.status)) return false;
      if (booking.paymentStatus !== 'PAID' && booking.status !== 'COMPLETED' && booking.status !== 'PAID') {
        // Для ожидания оплаты / подтверждённых показываем потенциальную выручку отдельно ниже.
        return false;
      }
      return dayKey(new Date(booking.startsAt)) === key;
    })
    .reduce((sum, booking) => sum + Number(booking.totalPrice || 0), 0);
}

function potentialRevenueForDay(bookings: Booking[], day: Date): number {
  const key = dayKey(day);
  return bookings
    .filter((booking) => {
      if (!['CONFIRMED', 'AWAITING_PAYMENT'].includes(booking.status)) return false;
      return dayKey(new Date(booking.startsAt)) === key;
    })
    .reduce((sum, booking) => sum + Number(booking.totalPrice || 0), 0);
}

export function OrgBookingsCalendar({ bookings, roomsById }: OrgBookingsCalendarProps) {
  const now = new Date();
  const [month, setMonth] = React.useState(now.getMonth());
  const [year, setYear] = React.useState(now.getFullYear());
  const [selected, setSelected] = React.useState(toDateInputValue(now));

  const selectedDate = new Date(`${selected}T00:00:00`);
  const firstDay = new Date(year, month, 1);
  let startWeekday = firstDay.getDay() - 1;
  if (startWeekday < 0) startWeekday = 6;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const counts = new Map<number, number>();
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, month, day);
    const n = bookings.filter((booking) => overlapsDay(booking, date)).length;
    if (n > 0) counts.set(day, n);
  }

  const dayBookings = bookings
    .filter((booking) => overlapsDay(booking, selectedDate))
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());

  const revenue = revenueForDay(bookings, selectedDate);
  const potential = potentialRevenueForDay(bookings, selectedDate);

  const cells: (number | null)[] = [];
  for (let i = 0; i < startWeekday; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const prevMonth = () => {
    if (month === 0) { setMonth(11); setYear(year - 1); }
    else setMonth(month - 1);
  };
  const nextMonth = () => {
    if (month === 11) { setMonth(0); setYear(year + 1); }
    else setMonth(month + 1);
  };

  return (
    <div className="card-premium rounded-xl p-5 h-fit sticky top-24">
      <div className="accent-line mb-3" />
      <h3 className="text-sm font-bold text-[#0f1729] mb-1">Календарь организации</h3>
      <p className="text-xs text-[#94a3b8] mb-4">Все бронирования помещений и выручка за день</p>

      <div className="flex items-center justify-between mb-4">
        <button type="button" onClick={prevMonth} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#f4f1ea] text-[#64748b]">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <div className="text-sm font-bold text-[#0f1729]">{MONTH_NAMES[month]} {year}</div>
        <button type="button" onClick={nextMonth} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#f4f1ea] text-[#64748b]">
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 mb-1">
        {WEEKDAYS.map((d) => (
          <div key={d} className="text-center text-[10px] font-bold uppercase tracking-wider text-[#94a3b8] py-1">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1 mb-4">
        {cells.map((day, i) => {
          if (day === null) return <div key={i} />;
          const date = new Date(year, month, day);
          const value = toDateInputValue(date);
          const count = counts.get(day) || 0;
          const isSelected = value === selected;
          return (
            <button
              key={i}
              type="button"
              onClick={() => setSelected(value)}
              className={cn(
                'relative h-10 rounded-lg text-xs font-medium transition-colors',
                isSelected ? 'bg-[#0f1729] text-white' : count > 0 ? 'bg-[#f0d78c]/40 text-[#0f1729] hover:bg-[#f0d78c]/70' : 'text-[#64748b] hover:bg-[#f4f1ea]',
              )}
            >
              {day}
              {count > 0 && (
                <span className={cn(
                  'absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full',
                  isSelected ? 'bg-[#d4a853]' : 'bg-[#d4a853]',
                )} />
              )}
            </button>
          );
        })}
      </div>

      <div className="rounded-xl bg-[#faf8f3] border border-[#e8e4dc] p-3 mb-4 space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wider text-[#94a3b8]">
          {selectedDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}
        </div>
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="text-[11px] text-[#94a3b8]">Выручка за день</div>
            <div className="text-lg font-bold text-[#0f1729]">{formatPrice(revenue)}</div>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-[#94a3b8]">Ожидается</div>
            <div className="text-sm font-semibold text-amber-700">{formatPrice(potential)}</div>
          </div>
        </div>
        <div className="text-xs text-[#64748b]">Заявок в этот день: <span className="font-semibold text-[#0f1729]">{dayBookings.length}</span></div>
      </div>

      <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
        {dayBookings.map((booking) => {
          const room = roomsById.get(booking.roomId);
          return (
            <Link
              key={booking.id}
              to={`/org/bookings/${booking.id}`}
              className="block rounded-lg border border-[#e8e4dc] bg-white p-2.5 hover:border-[#d4a853]/40 transition-colors"
            >
              <div className="text-sm font-semibold text-[#0f1729] truncate">{room?.name || 'Помещение'}</div>
              <div className="text-[11px] text-[#94a3b8] mt-0.5">
                {formatTime(booking.startsAt)}–{formatTime(booking.endsAt)} · {BOOKING_STATUS_LABELS[booking.status]}
              </div>
              <div className="text-xs font-bold text-[#0f1729] mt-1">{formatPrice(booking.totalPrice)}</div>
            </Link>
          );
        })}
        {dayBookings.length === 0 && (
          <p className="text-sm text-[#94a3b8] text-center py-4">На выбранный день броней нет</p>
        )}
      </div>
    </div>
  );
}
