import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getCurrentUser } from '../lib/auth';
import { getBookingsByUser, getRoomById, getOrgById, getMembersByUser, getNotificationsByUser, markNotificationRead } from '../lib/db';
import { updateBooking } from '../lib/db';
import { Badge, Button, Card, Modal } from '../components/ui';
import { BOOKING_STATUS_LABELS, PAYMENT_STATUS_LABELS } from '../types';
import type { Booking, BookingStatus } from '../types';
import { formatDate, formatPrice } from '../lib/utils';
import { Calendar, Clock, Building, Bell, Plus } from 'lucide-react';

function getStatusBadgeVariant(status: BookingStatus) {
  const map: Record<BookingStatus, 'yellow' | 'blue' | 'green' | 'red' | 'orange' | 'gray'> = {
    PENDING: 'yellow',
    CONFIRMED: 'blue',
    AWAITING_PAYMENT: 'orange',
    PAID: 'green',
    COMPLETED: 'gray',
    CANCELLED: 'red',
    REJECTED: 'red',
  };
  return map[status];
}

export default function DashboardPage() {
  const user = getCurrentUser();
  const navigate = useNavigate();
  const [cancelModal, setCancelModal] = React.useState<string | null>(null);
  const [, setRefresh] = React.useState(0);

  if (!user) {
    navigate('/login');
    return null;
  }

  const bookings = getBookingsByUser(user.id).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const members = getMembersByUser(user.id);
  const org = members.length > 0 ? getOrgById(members[0].organizationId) : null;
  const notifications = getNotificationsByUser(user.id).slice(0, 10);
  const unreadCount = notifications.filter(n => !n.readAt).length;

  const handleCancel = (bookingId: string) => {
    updateBooking(bookingId, { status: 'CANCELLED' });
    setCancelModal(null);
    setRefresh(r => r + 1);
  };

  const handleMarkRead = (notifId: string) => {
    markNotificationRead(notifId);
    setRefresh(r => r + 1);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Личный кабинет</h1>
          <p className="text-gray-500">Здравствуйте, {user.name}!</p>
        </div>
        <Link to="/">
          <Button><Plus className="w-4 h-4 mr-1" /> Найти помещение</Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Bookings */}
        <div className="lg:col-span-2">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-indigo-600" />
            Мои бронирования
          </h2>

          {bookings.length === 0 ? (
            <Card className="p-8 text-center">
              <div className="text-4xl mb-3">📋</div>
              <p className="text-gray-500 mb-4">У вас пока нет бронирований</p>
              <Link to="/" className="text-indigo-600 hover:text-indigo-700 font-medium">Найти помещение →</Link>
            </Card>
          ) : (
            <div className="space-y-3">
              {bookings.map(booking => {
                const room = getRoomById(booking.roomId);
                const canCancel = ['PENDING', 'CONFIRMED', 'AWAITING_PAYMENT'].includes(booking.status);
                return (
                  <Card key={booking.id} className="p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold text-gray-900">{room?.name || 'Помещение'}</h3>
                          <Badge variant={getStatusBadgeVariant(booking.status)}>
                            {BOOKING_STATUS_LABELS[booking.status]}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-sm text-gray-500">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {formatDate(booking.startsAt, 'dd.MM.yyyy HH:mm')} — {formatDate(booking.endsAt, 'dd.MM.yyyy HH:mm')}
                          </span>
                          <span className="font-medium text-indigo-600">{formatPrice(booking.totalPrice)}</span>
                        </div>
                        {booking.paymentInstructions && (
                          <div className="mt-2 text-xs bg-orange-50 border border-orange-200 rounded p-2 text-orange-700">
                            💳 {booking.paymentInstructions}
                          </div>
                        )}
                        {booking.rejectionReason && (
                          <div className="mt-2 text-xs bg-red-50 border border-red-200 rounded p-2 text-red-700">
                            ❌ Причина отклонения: {booking.rejectionReason}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Link to={`/rooms/${room?.slug}`} className="text-sm text-indigo-600 hover:text-indigo-700">
                          Подробнее
                        </Link>
                        {canCancel && (
                          <button
                            onClick={() => setCancelModal(booking.id)}
                            className="text-sm text-red-600 hover:text-red-700"
                          >
                            Отменить
                          </button>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Organization link */}
          <Card className="p-4">
            <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <Building className="w-5 h-5 text-indigo-600" />
              Организация
            </h3>
            {org ? (
              <div>
                <p className="text-sm text-gray-600 mb-2">{org.name}</p>
                <Link to="/org" className="text-sm text-indigo-600 hover:text-indigo-700 font-medium">
                  Кабинет организации →
                </Link>
              </div>
            ) : (
              <p className="text-sm text-gray-500">Вы не являетесь участником организации</p>
            )}
          </Card>

          {/* Notifications */}
          <Card className="p-4">
            <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <Bell className="w-5 h-5 text-indigo-600" />
              Уведомления
              {unreadCount > 0 && <span className="bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">{unreadCount}</span>}
            </h3>
            {notifications.length === 0 ? (
              <p className="text-sm text-gray-500">Нет уведомлений</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {notifications.map(n => (
                  <div
                    key={n.id}
                    className={`p-2 rounded-lg text-sm cursor-pointer ${!n.readAt ? 'bg-indigo-50 border border-indigo-100' : 'bg-gray-50'}`}
                    onClick={() => handleMarkRead(n.id)}
                  >
                    <div className="font-medium text-gray-900">{n.title}</div>
                    <div className="text-xs text-gray-500 mt-0.5">{n.message}</div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Cancel modal */}
      <Modal isOpen={!!cancelModal} onClose={() => setCancelModal(null)} title="Отменить бронирование">
        <p className="text-gray-600 mb-4">Вы уверены, что хотите отменить это бронирование? Это действие нельзя отменить.</p>
        <div className="flex gap-3 justify-end">
          <Button variant="secondary" onClick={() => setCancelModal(null)}>Нет, оставить</Button>
          <Button variant="danger" onClick={() => cancelModal && handleCancel(cancelModal)}>Да, отменить</Button>
        </div>
      </Modal>
    </div>
  );
}
