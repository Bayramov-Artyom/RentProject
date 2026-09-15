import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getRoomBySlug } from '../lib/db';
import { getCurrentUser } from '../lib/auth';
import { canViewRoom, canCreateBooking, getUserOrg } from '../lib/permissions';
import { createNewBooking } from '../lib/booking';
import { AvailabilityCalendar } from '../components/rooms/AvailabilityCalendar';
import { BookingForm } from '../components/bookings/BookingForm';
import { Badge } from '../components/ui';
import { ROOM_TYPE_LABELS, RENT_TYPE_LABELS, VISIBILITY_LABELS } from '../types';
import { formatPrice } from '../lib/utils';
import { MapPin, Users, Maximize, Clock, Shield, ArrowLeft } from 'lucide-react';

export default function RoomDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const user = getCurrentUser();
  const [submitting, setSubmitting] = React.useState(false);
  const [success, setSuccess] = React.useState(false);

  const room = slug ? getRoomBySlug(slug) : undefined;

  if (!room) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <div className="text-5xl mb-4">🔍</div>
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Помещение не найдено</h2>
        <p className="text-gray-500 mb-4">Возможно, оно было удалено или перемещено</p>
        <button onClick={() => navigate('/')} className="text-indigo-600 hover:text-indigo-700 font-medium">
          ← Вернуться в каталог
        </button>
      </div>
    );
  }

  if (!canViewRoom(user, room)) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <div className="text-5xl mb-4">🔒</div>
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Доступ ограничен</h2>
        <p className="text-gray-500 mb-4">
          {user
            ? 'Это помещение доступно только для сотрудников организации'
            : 'Войдите в аккаунт, чтобы просмотреть это помещение'}
        </p>
        {!user && (
          <button onClick={() => navigate('/login')} className="text-indigo-600 hover:text-indigo-700 font-medium">
            Войти →
          </button>
        )}
      </div>
    );
  }

  const price = room.rentType === 'HOURLY' ? room.pricePerHour || 0
    : room.rentType === 'DAILY' ? room.pricePerDay || 0
    : room.rentType === 'WEEKLY' ? room.pricePerWeek || 0
    : room.pricePerMonth || 0;

  const handleBooking = (data: { startsAt: string; endsAt: Date; comment: string; totalPrice: number }) => {
    if (!user) {
      navigate('/login');
      return;
    }
    setSubmitting(true);
    
    const userOrg = getUserOrg(user.id);
    const orgId = userOrg ? userOrg.organizationId : room.organizationId;

    setTimeout(() => {
      const result = createNewBooking({
        roomId: room.id,
        userId: user.id,
        organizationId: orgId,
        startsAt: data.startsAt,
        endsAt: data.endsAt.toISOString(),
        comment: data.comment,
        totalPrice: data.totalPrice,
      });

      if (result.success) {
        setSuccess(true);
      }
      setSubmitting(false);
    }, 500);
  };

  if (success) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <div className="text-5xl mb-4">✅</div>
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Заявка отправлена!</h2>
        <p className="text-gray-500 mb-6">Ваша заявка на бронирование успешно создана. Ожидайте подтверждения от администратора.</p>
        <div className="flex gap-3 justify-center">
          <button onClick={() => navigate('/dashboard')} className="text-indigo-600 hover:text-indigo-700 font-medium">
            Мои бронирования →
          </button>
          <button onClick={() => navigate('/')} className="text-gray-600 hover:text-gray-700 font-medium">
            В каталог
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-sm text-gray-600 hover:text-indigo-600 mb-6">
        <ArrowLeft className="w-4 h-4" /> Назад
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Photos */}
          <div className="aspect-[16/9] rounded-xl overflow-hidden bg-gray-100">
            {room.photos && room.photos.length > 0 ? (
              <img src={room.photos[0].url} alt={room.name} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-gray-400">Нет фото</div>
            )}
          </div>

          {/* Info */}
          <div>
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h1 className="text-2xl md:text-3xl font-bold text-gray-900">{room.name}</h1>
                <div className="flex items-center gap-2 mt-2">
                  <Badge variant="blue">{ROOM_TYPE_LABELS[room.roomType]}</Badge>
                  <Badge variant="gray">{RENT_TYPE_LABELS[room.rentType]}</Badge>
                  {room.visibility === 'EMPLOYEES_ONLY' && <Badge variant="purple">{VISIBILITY_LABELS[room.visibility]}</Badge>}
                </div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold text-indigo-600">
                  {price === 0 ? 'Бесплатно' : `${formatPrice(price)}`}
                </div>
                <div className="text-sm text-gray-500">
                  {price > 0 && (room.rentType === 'HOURLY' ? '/час' : room.rentType === 'DAILY' ? '/день' : room.rentType === 'WEEKLY' ? '/неделю' : '/месяц')}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 text-gray-600 mb-4">
              <MapPin className="w-4 h-4 flex-shrink-0" />
              <span>{room.address}, {room.city}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <Users className="w-5 h-5 text-indigo-600 mx-auto mb-1" />
                <div className="text-sm font-medium text-gray-900">{room.capacity} чел.</div>
                <div className="text-xs text-gray-500">Вместимость</div>
              </div>
              {room.area && (
                <div className="bg-gray-50 rounded-lg p-3 text-center">
                  <Maximize className="w-5 h-5 text-indigo-600 mx-auto mb-1" />
                  <div className="text-sm font-medium text-gray-900">{room.area} м²</div>
                  <div className="text-xs text-gray-500">Площадь</div>
                </div>
              )}
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <Clock className="w-5 h-5 text-indigo-600 mx-auto mb-1" />
                <div className="text-sm font-medium text-gray-900">{room.minBookingDuration} мин</div>
                <div className="text-xs text-gray-500">Мин. время</div>
              </div>
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <Shield className="w-5 h-5 text-indigo-600 mx-auto mb-1" />
                <div className="text-sm font-medium text-gray-900">{room.status === 'ACTIVE' ? 'Активно' : 'Неактивно'}</div>
                <div className="text-xs text-gray-500">Статус</div>
              </div>
            </div>

            <div className="prose prose-sm max-w-none">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Описание</h3>
              <p className="text-gray-600 leading-relaxed">{room.description}</p>
            </div>
          </div>

          {/* Calendar */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-3">Календарь доступности</h3>
            <AvailabilityCalendar roomId={room.id} />
          </div>
        </div>

        {/* Sidebar - Booking form */}
        <div className="lg:col-span-1">
          <div className="sticky top-24">
            {canCreateBooking(user, room) ? (
              <BookingForm room={room} onSubmit={handleBooking} loading={submitting} />
            ) : user ? (
              <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 text-sm text-yellow-800">
                <Shield className="w-5 h-5 mb-2" />
                Это помещение доступно только для сотрудников организации
              </div>
            ) : (
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-6 text-center">
                <p className="text-gray-600 mb-3">Войдите, чтобы забронировать помещение</p>
                <button
                  onClick={() => navigate('/login')}
                  className="bg-indigo-600 text-white px-6 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700"
                >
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
