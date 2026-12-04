import React from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { currentUser } from '../../lib/auth';
import { getBookingById, getRoomById, getUserById } from '../../lib/db';
import { canEditBookings, getUserOrgRole } from '../../lib/permissions';
import { bookingActive } from '../../lib/booking';
import { setCurrentOrg } from '../../lib/org';
import { BookingActions } from '../../components/bookings/BookingActions';
import { BookingChat } from '../../components/bookings/BookingChat';
import { Card, Badge } from '../../components/ui';
import { BOOKING_STATUS_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from '../../types';
import type { BookingStatus } from '../../types';
import { formatDate, formatPrice } from '../../lib/utils';
import { ArrowLeft } from 'lucide-react';

function getStatusVariant(status: BookingStatus): 'yellow' | 'blue' | 'green' | 'red' | 'orange' | 'gray' | 'gold' | 'navy' {
  const map: Record<BookingStatus, 'yellow' | 'blue' | 'green' | 'red' | 'orange' | 'gray' | 'gold' | 'navy'> = {
    PENDING: 'yellow', CONFIRMED: 'blue', AWAITING_PAYMENT: 'orange',
    PAID: 'green', COMPLETED: 'navy', CANCELLED: 'red', REJECTED: 'red',
  };
  return map[status];
}

export default function OrgBookingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const user = currentUser();
  const [, setRefresh] = React.useState(0);
  const booking = id ? getBookingById(id) : undefined;

  React.useEffect(() => {
    if (booking?.organizationId) setCurrentOrg(booking.organizationId);
  }, [booking?.organizationId]);

  if (!user || !id) return null;
  if (!booking || !getUserOrgRole(user.id, booking.organizationId)) {
    return (
      <div className="text-center py-16 animate-fade-in">
        <p className="text-[#64748b]">Бронирование не найдено</p>
        <Link to="/org/bookings" className="text-[#1e3a5f] hover:text-[#d6c093] font-semibold mt-2 inline-block">← Назад</Link>
      </div>
    );
  }

  const room = getRoomById(booking.roomId);
  const bookingUser = getUserById(booking.userId);
  const canManage = canEditBookings(user, booking.organizationId);

  return (
    <div className="max-w-3xl animate-fade-in">
      <button onClick={() => navigate('/org/bookings')} className="flex items-center gap-1.5 text-sm text-[#64748b] hover:text-[#d6c093] mb-6 transition-colors group">
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> Назад к бронированиям
      </button>

      <Card className="p-7" premium>
        <div className="flex items-start justify-between mb-8">
          <div>
            <h2 className="text-2xl font-bold text-[#0f1729]">{room?.name || 'Помещение'}</h2>
            <p className="text-sm text-[#94a3b8] mt-1">Бронирование #{booking.id.slice(0, 8)}</p>
          </div>
          <Badge variant={getStatusVariant(booking.status)} pulse={booking.status === 'PENDING'}>
            {BOOKING_STATUS_LABELS[booking.status]}
          </Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
          <div>
            <div className="accent-line mb-3" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#94a3b8] mb-3">Детали бронирования</h3>
            <div className="space-y-3 text-sm">
              {[
                ['Начало', formatDate(booking.startsAt)],
                ['Окончание', formatDate(booking.endsAt)],
                ['Стоимость', formatPrice(booking.totalPrice)],
                ...(booking.discountPercent ? [['Скидка сотрудника', `${booking.discountPercent}%`]] : []),
                ['Статус оплаты', PAYMENT_STATUS_LABELS[booking.paymentStatus]],
                ...(booking.paymentMethod ? [['Способ оплаты', PAYMENT_METHOD_LABELS[booking.paymentMethod]]] : []),
                ['Создано', formatDate(booking.createdAt)],
              ].map(([label, value], i) => (
                <div key={i} className="flex justify-between items-center py-1.5 border-b border-[#f4f1ea] last:border-0">
                  <span className="text-[#94a3b8]">{label}</span>
                  <span className={`font-medium ${label === 'Стоимость' ? 'text-[#0f1729] font-bold text-base' : 'text-[#475569]'}`}>{value}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="accent-line mb-3" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#94a3b8] mb-3">Пользователь</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between py-1.5 border-b border-[#f4f1ea]">
                <span className="text-[#94a3b8]">Имя</span>
                <span className="font-bold text-[#0f1729]">{bookingUser?.name}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#f4f1ea]">
                <span className="text-[#94a3b8]">Email</span>
                <span className="text-[#475569]">{bookingUser?.email}</span>
              </div>
            </div>
            {booking.comment && (
              <div className="mt-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#94a3b8] mb-2">Комментарий</h3>
                <p className="text-sm text-[#475569] bg-[#faf8f3] border border-[#e8e4dc] p-3 rounded-lg">{booking.comment}</p>
              </div>
            )}
          </div>
        </div>

        {booking.paymentInstructions && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6">
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800 mb-1">Инструкция по оплате</h4>
            <p className="text-sm text-amber-700">{booking.paymentInstructions}</p>
          </div>
        )}

        {booking.rejectionReason && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 mb-6">
            <h4 className="text-xs font-bold uppercase tracking-wider text-rose-800 mb-1">Причина отклонения</h4>
            <p className="text-sm text-rose-700">{booking.rejectionReason}</p>
          </div>
        )}

        {canManage && bookingActive(booking) && (
          <div className="border-t border-[#f4f1ea] pt-6">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#94a3b8] mb-4">Действия</h3>
            <BookingActions booking={booking} user={user} onChange={() => setRefresh(r => r + 1)} />
          </div>
        )}
      </Card>

      {canManage && (
        <div className="mt-6">
          <BookingChat booking={booking} user={user} onChange={() => setRefresh(r => r + 1)} />
        </div>
      )}
    </div>
  );
}
