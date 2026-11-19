import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getRoomBySlug } from '../lib/db';
import { getCurrentUser } from '../lib/auth';
import { canViewRoom, canCreateBooking } from '../lib/permissions';
import { createNewBooking } from '../lib/booking';
import { AvailabilityCalendar } from '../components/rooms/AvailabilityCalendar';
import { RoomReviews } from '../components/rooms/RoomReviews';
import { StarRating } from '../components/rooms/StarRating';
import { BookingForm } from '../components/bookings/BookingForm';
import { Badge } from '../components/ui';
import { ROOM_TYPE_LABELS, RENT_TYPE_LABELS, VISIBILITY_LABELS } from '../types';
import { getRoomRating } from '../lib/reviews';
import { formatPrice, toDateInputValue } from '../lib/utils';
import { MapPin, Users, Maximize, Clock, Shield, ArrowLeft, CheckCircle2 } from 'lucide-react';

export default function RoomDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const user = getCurrentUser();
  const [submitting, setSubmitting] = React.useState(false);
  const [success, setSuccess] = React.useState(false);
  const [bookingError, setBookingError] = React.useState('');
  const [startDate, setStartDate] = React.useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return toDateInputValue(tomorrow);
  });
  const bookingPanelRef = React.useRef<HTMLDivElement>(null);

  const handleSelectDate = (date: string) => {
    setStartDate(date);
    // На узких экранах панель бронирования находится под календарём.
    if (window.innerWidth < 1024) {
      bookingPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const room = slug ? getRoomBySlug(slug) : undefined;

  if (!room) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center animate-fade-in">
        <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-[#f4f1ea] to-[#e8e4dc] flex items-center justify-center">
          <span className="text-3xl">🔍</span>
        </div>
        <h2 className="text-xl font-bold text-[#0f1729] mb-2">Помещение не найдено</h2>
        <p className="text-[#64748b] mb-6">Возможно, оно было удалено или перемещено</p>
        <button onClick={() => navigate('/')} className="text-[#1e3a5f] hover:text-[#d4a853] font-semibold transition-colors">
          ← Вернуться в каталог
        </button>
      </div>
    );
  }

  if (!canViewRoom(user, room)) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center animate-fade-in">
        <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-violet-50 to-violet-100 flex items-center justify-center">
          <Shield className="w-8 h-8 text-violet-600" />
        </div>
        <h2 className="text-xl font-bold text-[#0f1729] mb-2">Доступ ограничен</h2>
        <p className="text-[#64748b] mb-6">
          {user ? 'Это помещение доступно только для сотрудников организации' : 'Войдите в аккаунт для просмотра'}
        </p>
        {!user && (
          <button onClick={() => navigate('/login')} className="btn-gold px-6 py-2.5 rounded-lg text-sm inline-flex items-center gap-2">
            Войти <span>→</span>
          </button>
        )}
      </div>
    );
  }

  const price = room.rentType === 'HOURLY' ? room.pricePerHour || 0
    : room.rentType === 'DAILY' ? room.pricePerDay || 0
    : room.rentType === 'WEEKLY' ? room.pricePerWeek || 0
    : room.pricePerMonth || 0;

  const priceUnit = room.rentType === 'HOURLY' ? '/час' : room.rentType === 'DAILY' ? '/день' : room.rentType === 'WEEKLY' ? '/неделю' : '/месяц';
  const roomRating = getRoomRating(room.id);

  const handleBooking = (data: { startsAt: string; endsAt: Date; comment: string; totalPrice: number }) => {
    if (!user) { navigate('/login'); return; }
    setSubmitting(true);
    setBookingError('');
    setTimeout(() => {
      const result = createNewBooking({
        roomId: room.id, userId: user.id,
        startsAt: data.startsAt, endsAt: data.endsAt.toISOString(),
        comment: data.comment, totalPrice: data.totalPrice,
      });
      if (result.success) setSuccess(true);
      else setBookingError(result.error || 'Не удалось отправить заявку');
      setSubmitting(false);
    }, 500);
  };

  if (success) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center animate-fade-in-up">
        <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-br from-emerald-50 to-emerald-100 flex items-center justify-center animate-scale-in">
          <CheckCircle2 className="w-10 h-10 text-emerald-600" />
        </div>
        <h2 className="text-2xl font-bold text-[#0f1729] mb-3">Заявка отправлена!</h2>
        <p className="text-[#64748b] mb-8 max-w-md mx-auto">Ваша заявка на бронирование успешно создана. Ожидайте подтверждения от администратора.</p>
        <div className="flex gap-4 justify-center">
          <button onClick={() => navigate('/dashboard')} className="btn-premium px-6 py-2.5 rounded-lg text-sm font-medium">
            Мои бронирования →
          </button>
          <button onClick={() => navigate('/')} className="px-6 py-2.5 rounded-lg text-sm font-medium text-[#64748b] hover:text-[#0f1729] transition-colors">
            В каталог
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <button onClick={() => navigate(-1)} className="flex items-center gap-1.5 text-sm text-[#64748b] hover:text-[#d4a853] mb-6 transition-colors group">
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> Назад
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main content */}
        <div className="lg:col-span-2 space-y-8 animate-fade-in-up">
          {/* Photo */}
          <div className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-gradient-to-br from-[#1e3a5f] to-[#0f1729] shadow-xl shadow-[#0f1729]/10">
            {room.photos && room.photos.length > 0 ? (
              <img src={room.photos[0].url} alt={room.name} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-white/40">Нет фото</div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0f1729]/40 via-transparent to-transparent" />
          </div>

          {/* Info */}
          <div>
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="navy">{ROOM_TYPE_LABELS[room.roomType]}</Badge>
                  <Badge variant="gold">{RENT_TYPE_LABELS[room.rentType]}</Badge>
                  {room.visibility === 'EMPLOYEES_ONLY' && <Badge variant="purple">{VISIBILITY_LABELS[room.visibility]}</Badge>}
                </div>
                <h1 className="text-3xl md:text-4xl font-bold text-[#0f1729] leading-tight">{room.name}</h1>
                {roomRating.count > 0 && (
                  <div className="mt-2">
                    <StarRating value={roomRating.average} size="sm" showValue />
                    <span className="text-xs text-[#94a3b8] ml-2">
                      ({roomRating.count} {roomRating.count === 1 ? 'отзыв' : roomRating.count < 5 ? 'отзыва' : 'отзывов'})
                    </span>
                  </div>
                )}
              </div>
              <div className="text-right flex-shrink-0">
                <div className="text-3xl font-bold text-[#0f1729]">
                  {price === 0 ? <span className="text-emerald-600">Бесплатно</span> : formatPrice(price)}
                </div>
                {price > 0 && <div className="text-sm text-[#94a3b8]">{priceUnit}</div>}
              </div>
            </div>

            <div className="flex items-center gap-2 text-[#64748b] mb-6">
              <MapPin className="w-4 h-4 text-[#d4a853]" />
              <span>{room.address}, {room.city}</span>
            </div>

            {/* Stats grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
              {[
                { icon: Users, label: 'Вместимость', value: `${room.capacity} чел.` },
                ...(room.area ? [{ icon: Maximize, label: 'Площадь', value: `${room.area} м²` }] : []),
                { icon: Clock, label: 'Мин. время', value: `${room.minBookingDuration} мин` },
                { icon: Shield, label: 'Статус', value: room.status === 'ACTIVE' ? 'Активно' : 'Неактивно' },
              ].map((stat, i) => (
                <div key={i} className="bg-[#faf8f3] rounded-xl p-4 border border-[#e8e4dc] hover:border-[#d4a853]/30 transition-colors">
                  <stat.icon className="w-5 h-5 text-[#d4a853] mb-2" />
                  <div className="text-sm font-bold text-[#0f1729]">{stat.value}</div>
                  <div className="text-xs text-[#94a3b8]">{stat.label}</div>
                </div>
              ))}
            </div>

            {/* Description */}
            <div className="mb-8">
              <div className="accent-line mb-3" />
              <h3 className="text-lg font-bold text-[#0f1729] mb-3">Описание</h3>
              <p className="text-[#475569] leading-relaxed">{room.description}</p>
            </div>
          </div>

          {/* Calendar */}
          <div>
            <div className="accent-line mb-3" />
            <h3 className="text-lg font-bold text-[#0f1729] mb-4">Календарь доступности</h3>
            <AvailabilityCalendar
              roomId={room.id}
              selectedDate={startDate}
              onSelectDate={canCreateBooking(user, room) ? handleSelectDate : undefined}
            />
          </div>

          <div className="mt-10">
            <RoomReviews roomId={room.id} user={user} />
          </div>
        </div>

        {/* Sidebar */}
        <div className="lg:col-span-1">
          <div ref={bookingPanelRef} className="sticky top-24 scroll-mt-24 animate-slide-in-right">
            {canCreateBooking(user, room) ? (
              <>
                {bookingError && (
                  <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-lg text-sm mb-4">{bookingError}</div>
                )}
                <BookingForm room={room} startDate={startDate} onStartDateChange={setStartDate} onSubmit={handleBooking} loading={submitting} />
              </>
            ) : user && room.status !== 'ACTIVE' ? (
              <div className="bg-white rounded-2xl border border-[#e8e4dc] p-6 text-sm text-[#475569]">
                Помещение сейчас неактивно и недоступно для бронирования
              </div>
            ) : user ? (
              <div className="bg-gradient-to-br from-violet-50 to-purple-50 border border-violet-200 rounded-2xl p-6">
                <Shield className="w-8 h-8 text-violet-600 mb-3" />
                <p className="text-sm font-medium text-violet-900">Это помещение доступно только для сотрудников организации</p>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-[#e8e4dc] p-8 text-center shadow-sm">
                <p className="text-[#475569] mb-4">Войдите, чтобы забронировать</p>
                <button onClick={() => navigate('/login')} className="btn-gold px-6 py-2.5 rounded-lg text-sm font-semibold w-full">
                  Войти
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
