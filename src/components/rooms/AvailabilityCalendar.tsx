import React from 'react';
import { getOccupiedDays } from '../../lib/booking';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn, toDateInputValue } from '../../lib/utils';

interface AvailabilityCalendarProps {
  roomId: string;
  selectedDate?: string;
  onSelectDate?: (date: string) => void;
}

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const MONTH_NAMES = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

export function AvailabilityCalendar({ roomId, selectedDate, onSelectDate }: AvailabilityCalendarProps) {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const initial = selectedDate ? new Date(`${selectedDate}T00:00:00`) : now;
  const [month, setMonth] = React.useState(initial.getMonth());
  const [year, setYear] = React.useState(initial.getFullYear());

  // Если дату поменяли в форме, календарь переходит на её месяц.
  React.useEffect(() => {
    if (!selectedDate) return;
    const d = new Date(`${selectedDate}T00:00:00`);
    setMonth(d.getMonth());
    setYear(d.getFullYear());
  }, [selectedDate]);

  const occupiedDays = getOccupiedDays(roomId, year, month);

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
    <div className="bg-white rounded-2xl border border-[#e8e4dc] p-5 shadow-sm">
      <div className="flex items-center justify-between mb-5">
        <button onClick={prevMonth} className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-[#f4f1ea] transition-colors text-[#64748b] hover:text-[#0f1729]">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h3 className="text-sm font-bold text-[#0f1729] tracking-wide">{MONTH_NAMES[month]} {year}</h3>
        <button onClick={nextMonth} className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-[#f4f1ea] transition-colors text-[#64748b] hover:text-[#0f1729]">
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 mb-2">
        {WEEKDAYS.map(d => (
          <div key={d} className="text-center text-[10px] font-bold uppercase tracking-wider text-[#94a3b8] py-2">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, i) => {
          if (day === null) return <div key={i} />;
          const date = new Date(year, month, day);
          const dateValue = toDateInputValue(date);
          const isPast = date < todayStart;
          const isOccupied = occupiedDays.has(day);
          const isToday = date.getTime() === todayStart.getTime();
          const isSelected = dateValue === selectedDate;
          const clickable = !!onSelectDate && !isPast;
          return (
            <button
              key={i}
              type="button"
              disabled={!clickable}
              onClick={() => onSelectDate?.(dateValue)}
              className={cn(
                'text-center py-2.5 text-sm rounded-lg relative transition-all duration-200',
                clickable ? 'cursor-pointer' : 'cursor-default',
                isPast && 'text-[#cbd5e1]',
                isOccupied && !isPast && !isSelected && 'bg-gradient-to-br from-rose-50 to-red-50 text-rose-700 font-bold border border-rose-100 hover:border-rose-300',
                !isOccupied && !isPast && !isSelected && 'text-[#1e293b] hover:bg-[#f4f1ea] font-medium',
                isToday && !isOccupied && !isSelected && 'ring-2 ring-[#d4a853] ring-offset-1 font-bold',
                isSelected && 'bg-[#0f1729] text-white font-bold shadow-md'
              )}
              title={isPast ? undefined : isOccupied ? 'Есть бронирования — выберите свободное время' : 'Свободно'}
            >
              {day}
              {isOccupied && !isPast && (
                <span className={cn('absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full', isSelected ? 'bg-rose-300' : 'bg-rose-400')} />
              )}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-5 mt-4 pt-4 border-t border-[#f4f1ea] text-xs text-[#64748b]">
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-gradient-to-br from-rose-50 to-red-50 border border-rose-200" /> Занято
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-white border border-[#e8e4dc]" /> Свободно
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded ring-2 ring-[#d4a853]" /> Сегодня
        </div>
        {onSelectDate && (
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-[#0f1729]" /> Выбрано
          </div>
        )}
      </div>
      {onSelectDate && <p className="text-xs text-[#94a3b8] mt-3">Нажмите на дату, чтобы выбрать её для бронирования</p>}
    </div>
  );
}
