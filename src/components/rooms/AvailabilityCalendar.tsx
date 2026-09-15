import React from 'react';
import { getOccupiedDays } from '../../lib/booking';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';

interface AvailabilityCalendarProps {
  roomId: string;
  initialMonth?: number;
  initialYear?: number;
}

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const MONTH_NAMES = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

export function AvailabilityCalendar({ roomId, initialMonth, initialYear }: AvailabilityCalendarProps) {
  const now = new Date();
  const [month, setMonth] = React.useState(initialMonth ?? now.getMonth());
  const [year, setYear] = React.useState(initialYear ?? now.getFullYear());
  const occupiedDays = getOccupiedDays(roomId, year, month);
  const today = now.getDate();
  const isCurrentMonth = month === now.getMonth() && year === now.getFullYear();

  const firstDay = new Date(year, month, 1);
  let startWeekday = firstDay.getDay() - 1;
  if (startWeekday < 0) startWeekday = 6;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const prevMonth = () => {
    if (month === 0) { setMonth(11); setYear(year - 1); }
    else setMonth(month - 1);
  };
  const nextMonth = () => {
    if (month === 11) { setMonth(0); setYear(year + 1); }
    else setMonth(month + 1);
  };

  const cells: (number | null)[] = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <div className="flex items-center justify-between mb-4">
        <button onClick={prevMonth} className="p-1 hover:bg-gray-100 rounded">
          <ChevronLeft className="w-5 h-5 text-gray-600" />
        </button>
        <h3 className="text-sm font-semibold text-gray-900">{MONTH_NAMES[month]} {year}</h3>
        <button onClick={nextMonth} className="p-1 hover:bg-gray-100 rounded">
          <ChevronRight className="w-5 h-5 text-gray-600" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 mb-2">
        {WEEKDAYS.map(d => (
          <div key={d} className="text-center text-xs font-medium text-gray-500 py-1">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, i) => {
          if (day === null) return <div key={i} />;
          const isPast = isCurrentMonth && day < today;
          const isOccupied = occupiedDays.has(day);
          const isToday = isCurrentMonth && day === today;
          return (
            <div
              key={i}
              className={cn(
                'text-center py-2 text-sm rounded-lg relative',
                isPast && 'text-gray-300',
                isOccupied && !isPast && 'bg-red-100 text-red-700 font-medium',
                !isOccupied && !isPast && 'text-gray-700 hover:bg-gray-50',
                isToday && 'ring-2 ring-indigo-500'
              )}
              title={isOccupied ? 'Занято' : 'Свободно'}
            >
              {day}
              {isOccupied && !isPast && (
                <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 bg-red-500 rounded-full" />
              )}
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-4 mt-3 text-xs text-gray-500">
        <div className="flex items-center gap-1">
          <span className="w-3 h-3 bg-red-100 rounded border border-red-200" /> Занято
        </div>
        <div className="flex items-center gap-1">
          <span className="w-3 h-3 bg-white rounded border border-gray-200" /> Свободно
        </div>
      </div>
    </div>
  );
}
