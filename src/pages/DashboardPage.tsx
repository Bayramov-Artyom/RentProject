import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { currentUser } from '../lib/auth';
import { getBookingById, userBookings, getRoomById, getOrgById, userMemberships, userNotifications, readNotification } from '../lib/db';
import { cancelByUser, USER_CANCELLABLE_STATUSES } from '../lib/booking';
import { setCurrentOrg } from '../lib/org';
import { canEditBookings } from '../lib/permissions';
import { Badge, Button, Card, Modal } from '../components/ui';
import { BOOKING_STATUS_LABELS, ORG_ROLE_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from '../types';
import type { BookingStatus, Notification } from '../types';
import { formatDate, formatPrice } from '../lib/utils';
import { Calendar, Clock, Building, Bell, Plus, ArrowRight } from 'lucide-react';

function getStatusBadgeVariant(status: BookingStatus): 'yellow' | 'blue' | 'green' | 'red' | 'orange' | 'gray' | 'gold' | 'navy' {
  const map: Record<BookingStatus, 'yellow' | 'blue' | 'green' | 'red' | 'orange' | 'gray' | 'gold' | 'navy'> = {
    PENDING: 'yellow', CONFIRMED: 'blue', AWAITING_PAYMENT: 'orange',
    PAID: 'green', COMPLETED: 'navy', CANCELLED: 'red', REJECTED: 'red',
  };
  return map[status];
}

export default function DashboardPage() {
  const user = currentUser();
  const navigate = useNavigate();
  const [cancelModal, setCancelModal] = React.useState<string | null>(null);
  const [cancelError, setCancelError] = React.useState('');
  const [, setRefresh] = React.useState(0);

  if (!user) { navigate('/login'); return null; }

  const bookings = userBookings(user.id).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const memberships = userMemberships(user.id)
    .map(member => ({ member, org: getOrgById(member.organizationId) }))
    .filter(m => m.org);
  const canCreateOrg = memberships.length === 0 || memberships.some(({ member }) => member.role === 'OWNER');
  const notifications = userNotifications(user.id).slice(0, 10);
  const unreadCount = notifications.filter(n => !n.readAt).length;

  const handleCancel = (bookingId: string) => {
    void cancelByUser(user, bookingId).then((result) => {
      if (!result.success) { setCancelError(result.error || 'Не удалось отменить заявку'); return; }
      setCancelModal(null);
      setRefresh(r => r + 1);
    });
  };

  const openOrg = (orgId: string) => {
    setCurrentOrg(orgId);
    navigate('/org');
  };

  const openNotification = (n: Notification) => {
    void readNotification(n.id).then(() => setRefresh(r => r + 1));
    if (!n.bookingId) return;
    const booking = getBookingById(n.bookingId);
    if (!booking) return;
    if (booking.userId === user.id) {
      navigate(`/bookings/${booking.id}`);
      return;
    }
    if (canEditBookings(user, booking.organizationId)) {
      setCurrentOrg(booking.organizationId);
      navigate(`/org/bookings/${booking.id}`);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-10">
        <div className="animate-fade-in-up">
          <div className="accent-line mb-3" />
          <h1 className="text-3xl font-bold text-[#0f1729]">Личный кабинет</h1>
          <p className="text-[#64748b] mt-1">Здравствуйте, <span className="font-semibold text-[#1e3a5f]">{user.name.split(' ')[0]}</span></p>
        </div>
        <Link to="/" className="animate-fade-in-up stagger-2">
          <Button variant="gold"><Plus className="w-4 h-4 mr-1.5" /> Найти помещение</Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Bookings */}
        <div className="lg:col-span-2 animate-fade-in-up stagger-2">
          <h2 className="text-lg font-bold text-[#0f1729] mb-5 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#d6c093]" />
            Мои бронирования
            <span className="text-sm font-normal text-[#94a3b8]">({bookings.length})</span>
          </h2>

          {bookings.length === 0 ? (
            <Card className="p-10 text-center" premium>
              <p className="text-[#64748b] mb-4">У вас пока нет бронирований</p>
              <Link to="/" className="text-[#1e3a5f] hover:text-[#d6c093] font-semibold transition-colors inline-flex items-center gap-1">
                Найти помещение <ArrowRight className="w-4 h-4" />
              </Link>
            </Card>
          ) : (
            <div className="space-y-3">
              {bookings.map((booking, i) => {
                const room = getRoomById(booking.roomId);
                const canCancel = USER_CANCELLABLE_STATUSES.includes(booking.status);
                return (
                  <div key={booking.id} className={`card-premium rounded-xl p-5 animate-fade-in-up stagger-${Math.min(i + 1, 6)}`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <h3 className="font-bold text-[#0f1729]">{room?.name || 'Помещение'}</h3>
                          <Badge variant={getStatusBadgeVariant(booking.status)}>
                            {BOOKING_STATUS_LABELS[booking.status]}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-4 text-sm text-[#64748b]">
                          <span className="flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-[#94a3b8]" />
                            {formatDate(booking.startsAt, 'dd.MM.yyyy HH:mm')} — {formatDate(booking.endsAt, 'HH:mm')}
                          </span>
                          <span className="font-bold text-[#0f1729]">{formatPrice(booking.totalPrice)}</span>
                          {booking.totalPrice > 0 && (
                            <span className="text-xs">Оплата: {PAYMENT_STATUS_LABELS[booking.paymentStatus]}</span>
                          )}
                        </div>
                        {booking.status === 'AWAITING_PAYMENT' && (
                          <div className="mt-2.5 text-xs bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-amber-800 space-y-1">
                            <div className="font-semibold">
                              💳 Ожидается оплата {formatPrice(booking.totalPrice)}
                              {booking.paymentMethod && ` · ${PAYMENT_METHOD_LABELS[booking.paymentMethod]}`}
                            </div>
                            {booking.paymentInstructions && <div className="whitespace-pre-line">{booking.paymentInstructions}</div>}
                          </div>
                        )}
                        {booking.status === 'PAID' && booking.paymentMethod && (
                          <div className="mt-2.5 text-xs bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 text-emerald-800">
                            ✅ Оплачено · {PAYMENT_METHOD_LABELS[booking.paymentMethod]}
                          </div>
                        )}
                        {booking.rejectionReason && (
                          <div className="mt-2.5 text-xs bg-rose-50 border border-rose-200 rounded-lg p-2.5 text-rose-700">
                            ❌ {booking.rejectionReason}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <Link to={`/bookings/${booking.id}`} className="text-sm text-[#1e3a5f] hover:text-[#d6c093] font-medium transition-colors">
                          Подробнее →
                        </Link>
                        {canCancel && (
                          <button onClick={() => setCancelModal(booking.id)} className="text-sm text-rose-500 hover:text-rose-700 font-medium transition-colors">
                            Отменить
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-5 animate-fade-in-up stagger-3">
          <Card className="p-5" premium>
            <h3 className="font-bold text-[#0f1729] mb-3 flex items-center gap-2">
              <Building className="w-5 h-5 text-[#d6c093]" />
              Организации
            </h3>
            {memberships.length > 0 ? (
              <div className="space-y-1 mb-3">
                {memberships.map(({ member, org }) => (
                  <button
                    key={member.id}
                    onClick={() => openOrg(member.organizationId)}
                    className="w-full flex items-center justify-between gap-2 p-2.5 rounded-lg text-left hover:bg-[#faf8f3] transition-colors group"
                  >
                    <span className="text-sm font-medium text-[#475569] group-hover:text-[#0f1729]">{org!.name}</span>
                    <span className="flex items-center gap-1 text-xs text-[#94a3b8]">
                      {ORG_ROLE_LABELS[member.role]} <ArrowRight className="w-3.5 h-3.5 group-hover:text-[#d6c093]" />
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[#94a3b8] mb-3">Вы не являетесь участником организации</p>
            )}
            {canCreateOrg && (
              <Link to="/org/new" className="text-sm text-[#1e3a5f] hover:text-[#d6c093] font-semibold transition-colors inline-flex items-center gap-1">
                <Plus className="w-3.5 h-3.5" /> Создать организацию
              </Link>
            )}
          </Card>

          <Card className="p-5" premium>
            <h3 className="font-bold text-[#0f1729] mb-3 flex items-center gap-2">
              <Bell className="w-5 h-5 text-[#d6c093]" />
              Уведомления
              {unreadCount > 0 && (
                <span className="ml-auto bg-rose-500 text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </h3>
            {notifications.length === 0 ? (
              <p className="text-sm text-[#94a3b8]">Нет уведомлений</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {notifications.map(n => (
                  <div
                    key={n.id}
                    className={`p-3 rounded-lg text-sm cursor-pointer transition-all ${!n.readAt ? 'bg-amber-50 border border-amber-100 hover:border-amber-200' : 'hover:bg-[#faf8f3]'}`}
                    onClick={() => openNotification(n)}
                  >
                    <div className="font-semibold text-[#0f1729] text-xs">{n.title}</div>
                    <div className="text-[11px] text-[#64748b] mt-0.5">{n.message}</div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <Modal isOpen={!!cancelModal} onClose={() => { setCancelModal(null); setCancelError(''); }} title="Отменить бронирование">
        <p className="text-[#475569] mb-5">Вы уверены, что хотите отменить это бронирование?</p>
        {cancelError && <div className="text-sm text-rose-600 bg-rose-50 border border-rose-100 p-2.5 rounded-lg mb-4">{cancelError}</div>}
        <div className="flex gap-3 justify-end">
          <Button variant="secondary" onClick={() => setCancelModal(null)}>Нет, оставить</Button>
          <Button variant="danger" onClick={() => cancelModal && handleCancel(cancelModal)}>Да, отменить</Button>
        </div>
      </Modal>
    </div>
  );
}
