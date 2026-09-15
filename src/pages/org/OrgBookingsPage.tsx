import React from 'react';
import { Link } from 'react-router-dom';
import { getCurrentUser } from '../../lib/auth';
import { getMembersByUser, getOrgById, getBookingsByOrg, getRoomById, getUserById, updateBooking, getBookingById } from '../../lib/db';
import { canManageOrg } from '../../lib/permissions';
import { Card, Badge, Button, Select, Modal, Textarea } from '../../components/ui';
import { BOOKING_STATUS_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from '../../types';
import type { Booking, BookingStatus, PaymentMethod } from '../../types';
import { formatDate, formatPrice } from '../../lib/utils';
import { Check, X, CreditCard, Eye } from 'lucide-react';

function getStatusVariant(status: BookingStatus): 'yellow' | 'blue' | 'green' | 'red' | 'orange' | 'gray' {
  const map: Record<BookingStatus, 'yellow' | 'blue' | 'green' | 'red' | 'orange' | 'gray'> = {
    PENDING: 'yellow', CONFIRMED: 'blue', AWAITING_PAYMENT: 'orange',
    PAID: 'green', COMPLETED: 'gray', CANCELLED: 'red', REJECTED: 'red',
  };
  return map[status];
}

export default function OrgBookingsPage() {
  const user = getCurrentUser();
  const [statusFilter, setStatusFilter] = React.useState('');
  const [rejectModal, setRejectModal] = React.useState<string | null>(null);
  const [paymentModal, setPaymentModal] = React.useState<string | null>(null);
  const [rejectReason, setRejectReason] = React.useState('');
  const [paymentMethod, setPaymentMethod] = React.useState<PaymentMethod>('INVOICE');
  const [paymentInstructions, setPaymentInstructions] = React.useState('');
  const [, setRefresh] = React.useState(0);

  if (!user) return null;
  const members = getMembersByUser(user.id);
  const org = getOrgById(members[0].organizationId);
  if (!org) return null;
  const { canManage } = canManageOrg(user, org.id);

  let bookings = getBookingsByOrg(org.id).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  if (statusFilter) {
    bookings = bookings.filter(b => b.status === statusFilter);
  }

  const handleConfirm = (bookingId: string) => {
    const booking = getBookingById(bookingId);
    if (!booking) return;
    const newStatus = booking.totalPrice > 0 ? 'AWAITING_PAYMENT' : 'CONFIRMED';
    const newPaymentStatus = booking.totalPrice > 0 ? 'AWAITING' : booking.paymentStatus;
    updateBooking(bookingId, { status: newStatus, paymentStatus: newPaymentStatus });
    setRefresh(r => r + 1);
  };

  const handleReject = () => {
    if (!rejectModal) return;
    updateBooking(rejectModal, { status: 'REJECTED', rejectionReason: rejectReason });
    setRejectModal(null);
    setRejectReason('');
    setRefresh(r => r + 1);
  };

  const handleRequestPayment = (bookingId: string) => {
    updateBooking(bookingId, { status: 'AWAITING_PAYMENT', paymentStatus: 'AWAITING' });
    setRefresh(r => r + 1);
  };

  const handleMarkPaid = () => {
    if (!paymentModal) return;
    updateBooking(paymentModal, {
      status: 'PAID',
      paymentStatus: 'PAID',
      paymentMethod,
      paymentInstructions: paymentInstructions || undefined,
    });
    setPaymentModal(null);
    setPaymentInstructions('');
    setRefresh(r => r + 1);
  };

  const handleComplete = (bookingId: string) => {
    updateBooking(bookingId, { status: 'COMPLETED' });
    setRefresh(r => r + 1);
  };

  const handleCancel = (bookingId: string) => {
    updateBooking(bookingId, { status: 'CANCELLED' });
    setRefresh(r => r + 1);
  };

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
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-gray-900">Бронирования ({bookings.length})</h2>
        <div className="w-48">
          <Select options={statusOptions} value={statusFilter} onChange={e => setStatusFilter(e.target.value)} />
        </div>
      </div>

      <div className="space-y-3">
        {bookings.map(booking => {
          const room = getRoomById(booking.roomId);
          const bookingUser = getUserById(booking.userId);
          const isActive = ['PENDING', 'CONFIRMED', 'AWAITING_PAYMENT', 'PAID'].includes(booking.status);

          return (
            <Card key={booking.id} className="p-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <h3 className="font-semibold text-gray-900">{room?.name || 'Помещение'}</h3>
                    <Badge variant={getStatusVariant(booking.status)}>
                      {BOOKING_STATUS_LABELS[booking.status]}
                    </Badge>
                  </div>
                  <div className="text-sm text-gray-500 space-y-0.5">
                    <div>👤 {bookingUser?.name} ({bookingUser?.email})</div>
                    <div>🕐 {formatDate(booking.startsAt)} — {formatDate(booking.endsAt)}</div>
                    <div>💰 {formatPrice(booking.totalPrice)}</div>
                    {booking.comment && <div className="text-gray-400">💬 {booking.comment}</div>}
                    {booking.paymentInstructions && <div className="text-orange-600">💳 {booking.paymentInstructions}</div>}
                    {booking.rejectionReason && <div className="text-red-600">❌ {booking.rejectionReason}</div>}
                  </div>
                </div>

                {canManage && (
                  <div className="flex flex-wrap items-center gap-2">
                    {booking.status === 'PENDING' && (
                      <>
                        <Button size="sm" onClick={() => handleConfirm(booking.id)}>
                          <Check className="w-3.5 h-3.5 mr-1" /> Подтвердить
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => setRejectModal(booking.id)}>
                          <X className="w-3.5 h-3.5 mr-1" /> Отклонить
                        </Button>
                      </>
                    )}
                    {booking.status === 'CONFIRMED' && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => handleRequestPayment(booking.id)}>
                          <CreditCard className="w-3.5 h-3.5 mr-1" /> Запросить оплату
                        </Button>
                        <Button size="sm" onClick={() => { setPaymentModal(booking.id); }}>
                          Отметить оплаченной
                        </Button>
                      </>
                    )}
                    {booking.status === 'AWAITING_PAYMENT' && (
                      <Button size="sm" onClick={() => { setPaymentModal(booking.id); }}>
                        <CreditCard className="w-3.5 h-3.5 mr-1" /> Отметить оплаченной
                      </Button>
                    )}
                    {booking.status === 'PAID' && (
                      <Button size="sm" variant="secondary" onClick={() => handleComplete(booking.id)}>
                        Завершить
                      </Button>
                    )}
                    {isActive && (
                      <Button size="sm" variant="ghost" onClick={() => handleCancel(booking.id)}>
                        Отменить
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {bookings.length === 0 && (
        <div className="text-center py-12">
          <div className="text-4xl mb-3">📅</div>
          <p className="text-gray-500">Нет бронирований</p>
        </div>
      )}

      {/* Reject modal */}
      <Modal isOpen={!!rejectModal} onClose={() => setRejectModal(null)} title="Отклонить бронирование">
        <Textarea
          label="Причина отклонения"
          value={rejectReason}
          onChange={e => setRejectReason(e.target.value)}
          rows={3}
          placeholder="Укажите причину..."
        />
        <div className="flex gap-3 justify-end mt-4">
          <Button variant="secondary" onClick={() => setRejectModal(null)}>Отмена</Button>
          <Button variant="danger" onClick={handleReject}>Отклонить</Button>
        </div>
      </Modal>

      {/* Payment modal */}
      <Modal isOpen={!!paymentModal} onClose={() => setPaymentModal(null)} title="Отметить как оплаченное">
        <div className="space-y-4">
          <Select
            label="Способ оплаты"
            options={Object.entries(PAYMENT_METHOD_LABELS).map(([v, l]) => ({ value: v, label: l }))}
            value={paymentMethod}
            onChange={e => setPaymentMethod(e.target.value as PaymentMethod)}
          />
          <Textarea
            label="Инструкция по оплате (необязательно)"
            value={paymentInstructions}
            onChange={e => setPaymentInstructions(e.target.value)}
            rows={3}
            placeholder="Реквизиты, ссылка, адрес..."
          />
          <div className="flex gap-3 justify-end">
            <Button variant="secondary" onClick={() => setPaymentModal(null)}>Отмена</Button>
            <Button onClick={handleMarkPaid}>Подтвердить оплату</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
