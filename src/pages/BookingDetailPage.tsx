import React from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { currentUser } from '../lib/auth';
import { getBookingById, getRoomById } from '../lib/db';
import { canEditBooking, isSiteAdmin } from '../lib/permissions';
import { setCurrentOrg } from '../lib/org';
import { BookingChat } from '../components/bookings/BookingChat';
import { Badge, Card } from '../components/ui';
import { BOOKING_STATUS_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from '../types';
import type { BookingStatus } from '../types';
import { formatDate, formatPrice } from '../lib/utils';
import { ArrowLeft } from 'lucide-react';

function getStatusVariant(status: BookingStatus): 'yellow' | 'blue' | 'green' | 'red' | 'orange' | 'gray' | 'gold' | 'navy' {
  const map: Record<BookingStatus, 'yellow' | 'blue' | 'green' | 'red' | 'orange' | 'gray' | 'gold' | 'navy'> = {
    PENDING: 'yellow', CONFIRMED: 'blue', AWAITING_PAYMENT: 'orange',
    PAID: 'green', COMPLETED: 'navy', CANCELLED: 'red', REJECTED: 'red',
  };
  return map[status];
}

export default function BookingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const user = currentUser();
  const [, setRefresh] = React.useState(0);

  if (!user) return <Navigate to="/login" replace />;
  if (!id) return null;

  const booking = getBookingById(id);
  if (!booking || !canEditBooking(user, booking)) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <p className="text-[#64748b]">Заявка не найдена</p>
        <Link to="/dashboard" className="text-[#1e3a5f] hover:text-[#d4a853] font-semibold mt-2 inline-block">← В кабинет</Link>
      </div>
    );
  }

  if (isSiteAdmin(user) && booking.userId !== user.id) {
    setCurrentOrg(booking.organizationId);
    return <Navigate to={`/org/bookings/${booking.id}`} replace />;
  }

  const room = getRoomById(booking.roomId);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <button onClick={() => navigate('/dashboard')} className="flex items-center gap-1.5 text-sm text-[#64748b] hover:text-[#d4a853] mb-6 transition-colors group">
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> В личный кабинет
      </button>

      <Card className="p-7" premium>
        <div className="flex items-start justify-between mb-6 gap-3 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-[#0f1729]">{room?.name || 'Помещение'}</h1>
            <p className="text-sm text-[#94a3b8] mt-1">Заявка #{booking.id.slice(0, 8)}</p>
          </div>
          <Badge variant={getStatusVariant(booking.status)}>{BOOKING_STATUS_LABELS[booking.status]}</Badge>
        </div>

        <div className="space-y-2 text-sm mb-6">
          <div className="flex justify-between border-b border-[#f4f1ea] py-2">
            <span className="text-[#94a3b8]">Время</span>
            <span className="font-medium text-[#475569]">{formatDate(booking.startsAt)} — {formatDate(booking.endsAt)}</span>
          </div>
          <div className="flex justify-between border-b border-[#f4f1ea] py-2">
            <span className="text-[#94a3b8]">Стоимость</span>
            <span className="font-bold text-[#0f1729]">{formatPrice(booking.totalPrice)}</span>
          </div>
          {booking.discountPercent ? (
            <div className="flex justify-between border-b border-[#f4f1ea] py-2">
              <span className="text-[#94a3b8]">Скидка сотрудника</span>
              <span className="text-emerald-700 font-medium">{booking.discountPercent}%</span>
            </div>
          ) : null}
          <div className="flex justify-between border-b border-[#f4f1ea] py-2">
            <span className="text-[#94a3b8]">Оплата</span>
            <span className="text-[#475569]">{PAYMENT_STATUS_LABELS[booking.paymentStatus]}{booking.paymentMethod ? ` · ${PAYMENT_METHOD_LABELS[booking.paymentMethod]}` : ''}</span>
          </div>
        </div>

        {booking.paymentInstructions && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-4 text-sm text-amber-800 whitespace-pre-line">
            {booking.paymentInstructions}
          </div>
        )}
        {booking.rejectionReason && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 mb-4 text-sm text-rose-700">
            {booking.rejectionReason}
          </div>
        )}

        {room && (
          <Link to={`/rooms/${room.slug}`} className="text-sm font-semibold text-[#1e3a5f] hover:text-[#d4a853]">
            Открыть помещение →
          </Link>
        )}
      </Card>

      <div className="mt-6">
        <BookingChat booking={booking} user={user} onChange={() => setRefresh((n) => n + 1)} />
      </div>
    </div>
  );
}
