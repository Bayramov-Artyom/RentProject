import React from 'react';
import { Link } from 'react-router-dom';
import { getCurrentUser } from '../../lib/auth';
import { getOrgById, getBookingsByOrg, getRoomById, getUserById } from '../../lib/db';
import { canManageOrg } from '../../lib/permissions';
import { getCurrentMembership } from '../../lib/org';
import { BookingActions } from '../../components/bookings/BookingActions';
import { Badge, Select } from '../../components/ui';
import { BOOKING_STATUS_LABELS, PAYMENT_METHOD_LABELS } from '../../types';
import type { BookingStatus } from '../../types';
import { formatDate, formatPrice } from '../../lib/utils';

function getStatusVariant(status: BookingStatus): 'yellow' | 'blue' | 'green' | 'red' | 'orange' | 'gray' | 'gold' | 'navy' {
  const map: Record<BookingStatus, 'yellow' | 'blue' | 'green' | 'red' | 'orange' | 'gray' | 'gold' | 'navy'> = {
    PENDING: 'yellow', CONFIRMED: 'blue', AWAITING_PAYMENT: 'orange',
    PAID: 'green', COMPLETED: 'navy', CANCELLED: 'red', REJECTED: 'red',
  };
  return map[status];
}

export default function OrgBookingsPage() {
  const user = getCurrentUser();
  const [statusFilter, setStatusFilter] = React.useState('');
  const [, setRefresh] = React.useState(0);

  if (!user) return null;
  const member = getCurrentMembership(user.id);
  const org = member ? getOrgById(member.organizationId) : undefined;
  if (!org) return null;
  const { canManage } = canManageOrg(user, org.id);

  let bookings = getBookingsByOrg(org.id).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  if (statusFilter) bookings = bookings.filter(b => b.status === statusFilter);

  const statusOptions = [
    { value: '', label: 'Все статусы' },
    { value: 'PENDING', label: 'Ожидают подтверждения' },
    { value: 'CONFIRMED', label: 'Подтверждённые' },
    { value: 'AWAITING_PAYMENT', label: 'Ожидают оплату' },
    { value: 'PAID', label: 'Оплаченные' },
    { value: 'COMPLETED', label: 'Завершённые' },
    { value: 'CANCELLED', label: 'Отменённые' },
    { value: 'REJECTED', label: 'Отклонённые' },
  ];

  return (
    <div>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <h2 className="text-lg font-bold text-[#0f1729]">Бронирования <span className="text-[#94a3b8] font-normal">({bookings.length})</span></h2>
        <div className="w-48">
          <Select options={statusOptions} value={statusFilter} onChange={e => setStatusFilter(e.target.value)} />
        </div>
      </div>

      <div className="space-y-3">
        {bookings.map((booking, i) => {
          const room = getRoomById(booking.roomId);
          const bookingUser = getUserById(booking.userId);

          return (
            <div key={booking.id} className={`card-premium rounded-xl p-5 animate-fade-in-up stagger-${Math.min(i + 1, 6)}`}>
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <Link to={`/org/bookings/${booking.id}`} className="font-bold text-[#0f1729] hover:text-[#d4a853] transition-colors">
                      {room?.name || 'Помещение'}
                    </Link>
                    <Badge variant={getStatusVariant(booking.status)} pulse={booking.status === 'PENDING'}>
                      {BOOKING_STATUS_LABELS[booking.status]}
                    </Badge>
                  </div>
                  <div className="text-sm text-[#64748b] space-y-1">
                    <div className="flex items-center gap-1.5">👤 <span className="font-medium text-[#475569]">{bookingUser?.name}</span> <span className="text-[#94a3b8]">({bookingUser?.email})</span></div>
                    <div className="flex items-center gap-1.5">🕐 {formatDate(booking.startsAt)} — {formatDate(booking.endsAt)}</div>
                    <div className="flex items-center gap-1.5 font-bold text-[#0f1729]">💰 {formatPrice(booking.totalPrice)}</div>
                    {booking.comment && <div className="text-[#94a3b8]">💬 {booking.comment}</div>}
                    {booking.paymentInstructions && (
                      <div className="text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-2.5 py-1.5 mt-2 inline-block">
                        💳 {booking.paymentMethod && `${PAYMENT_METHOD_LABELS[booking.paymentMethod]}: `}{booking.paymentInstructions}
                      </div>
                    )}
                    {booking.rejectionReason && <div className="text-rose-700 bg-rose-50 border border-rose-100 rounded-lg px-2.5 py-1.5 mt-2 inline-block">❌ {booking.rejectionReason}</div>}
                  </div>
                </div>

                {canManage && (
                  <div className="lg:max-w-md">
                    <BookingActions booking={booking} user={user} onChange={() => setRefresh(r => r + 1)} />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {bookings.length === 0 && (
        <div className="text-center py-16 animate-fade-in">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-[#f4f1ea] to-[#e8e4dc] flex items-center justify-center">
            <span className="text-2xl">📅</span>
          </div>
          <p className="text-[#64748b]">Нет бронирований</p>
        </div>
      )}
    </div>
  );
}
