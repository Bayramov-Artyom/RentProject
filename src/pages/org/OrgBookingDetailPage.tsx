import React from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { getCurrentUser } from '../../lib/auth';
import { getBookingById, getRoomById, getUserById, updateBooking, getMembersByUser } from '../../lib/db';
import { canManageOrg } from '../../lib/permissions';
import { Card, Badge, Button, Modal, Textarea } from '../../components/ui';
import { BOOKING_STATUS_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from '../../types';
import type { BookingStatus, PaymentMethod } from '../../types';
import { formatDate, formatPrice } from '../../lib/utils';
import { ArrowLeft, Check, X, CreditCard } from 'lucide-react';

function getStatusVariant(status: BookingStatus): 'yellow' | 'blue' | 'green' | 'red' | 'orange' | 'gray' {
  const map: Record<BookingStatus, 'yellow' | 'blue' | 'green' | 'red' | 'orange' | 'gray'> = {
    PENDING: 'yellow', CONFIRMED: 'blue', AWAITING_PAYMENT: 'orange',
    PAID: 'green', COMPLETED: 'gray', CANCELLED: 'red', REJECTED: 'red',
  };
  return map[status];
}

export default function OrgBookingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const user = getCurrentUser();
  const [rejectModal, setRejectModal] = React.useState(false);
  const [paymentModal, setPaymentModal] = React.useState(false);
  const [rejectReason, setRejectReason] = React.useState('');
  const [paymentMethod, setPaymentMethod] = React.useState<PaymentMethod>('INVOICE');
  const [paymentInstructions, setPaymentInstructions] = React.useState('');
  const [, setRefresh] = React.useState(0);

  if (!user || !id) return null;
  
  const booking = getBookingById(id);
  if (!booking) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Бронирование не найдено</p>
        <Link to="/org/bookings" className="text-indigo-600">← Назад к списку</Link>
      </div>
    );
  }

  const room = getRoomById(booking.roomId);
  const bookingUser = getUserById(booking.userId);
  const members = getMembersByUser(user.id);
  const { canManage } = canManageOrg(user, booking.organizationId);
  const isActive = ['PENDING', 'CONFIRMED', 'AWAITING_PAYMENT', 'PAID'].includes(booking.status);

  const handleConfirm = () => {
    const newStatus = booking.totalPrice > 0 ? 'AWAITING_PAYMENT' : 'CONFIRMED';
    const newPaymentStatus = booking.totalPrice > 0 ? 'AWAITING' : booking.paymentStatus;
    updateBooking(booking.id, { status: newStatus, paymentStatus: newPaymentStatus });
    setRefresh(r => r + 1);
  };

  const handleReject = () => {
    updateBooking(booking.id, { status: 'REJECTED', rejectionReason: rejectReason });
    setRejectModal(false);
    setRefresh(r => r + 1);
  };

  const handleMarkPaid = () => {
    updateBooking(booking.id, {
      status: 'PAID',
      paymentStatus: 'PAID',
      paymentMethod,
      paymentInstructions: paymentInstructions || undefined,
    });
    setPaymentModal(false);
    setRefresh(r => r + 1);
  };

  const handleComplete = () => {
    updateBooking(booking.id, { status: 'COMPLETED' });
    setRefresh(r => r + 1);
  };

  const handleCancel = () => {
    updateBooking(booking.id, { status: 'CANCELLED' });
    setRefresh(r => r + 1);
  };

  return (
    <div className="max-w-3xl">
      <button onClick={() => navigate('/org/bookings')} className="flex items-center gap-1 text-sm text-gray-600 hover:text-indigo-600 mb-6">
        <ArrowLeft className="w-4 h-4" /> Назад к бронированиям
      </button>

      <Card className="p-6">
        <div className="flex items-start justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold text-gray-900">{room?.name || 'Помещение'}</h2>
            <p className="text-sm text-gray-500 mt-1">Бронирование #{booking.id.slice(0, 8)}</p>
          </div>
          <Badge variant={getStatusVariant(booking.status)}>
            {BOOKING_STATUS_LABELS[booking.status]}
          </Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div>
            <h3 className="text-sm font-medium text-gray-500 mb-2">Информация о бронировании</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Начало:</span>
                <span className="font-medium">{formatDate(booking.startsAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Окончание:</span>
                <span className="font-medium">{formatDate(booking.endsAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Стоимость:</span>
                <span className="font-bold text-indigo-600">{formatPrice(booking.totalPrice)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Статус оплаты:</span>
                <span>{PAYMENT_STATUS_LABELS[booking.paymentStatus]}</span>
              </div>
              {booking.paymentMethod && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Способ оплаты:</span>
                  <span>{PAYMENT_METHOD_LABELS[booking.paymentMethod]}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-gray-500">Создано:</span>
                <span>{formatDate(booking.createdAt)}</span>
              </div>
            </div>
          </div>
          <div>
            <h3 className="text-sm font-medium text-gray-500 mb-2">Пользователь</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Имя:</span>
                <span className="font-medium">{bookingUser?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Email:</span>
                <span>{bookingUser?.email}</span>
              </div>
            </div>
            {booking.comment && (
              <div className="mt-4">
                <h3 className="text-sm font-medium text-gray-500 mb-1">Комментарий</h3>
                <p className="text-sm text-gray-700 bg-gray-50 p-2 rounded">{booking.comment}</p>
              </div>
            )}
          </div>
        </div>

        {booking.paymentInstructions && (
          <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 mb-6">
            <h4 className="text-sm font-medium text-orange-800 mb-1">Инструкция по оплате</h4>
            <p className="text-sm text-orange-700">{booking.paymentInstructions}</p>
          </div>
        )}

        {booking.rejectionReason && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-6">
            <h4 className="text-sm font-medium text-red-800 mb-1">Причина отклонения</h4>
            <p className="text-sm text-red-700">{booking.rejectionReason}</p>
          </div>
        )}

        {/* Actions */}
        {canManage && (
          <div className="border-t pt-4">
            <h3 className="text-sm font-medium text-gray-500 mb-3">Действия</h3>
            <div className="flex flex-wrap gap-2">
              {booking.status === 'PENDING' && (
                <>
                  <Button size="sm" onClick={handleConfirm}>
                    <Check className="w-3.5 h-3.5 mr-1" /> Подтвердить
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => setRejectModal(true)}>
                    <X className="w-3.5 h-3.5 mr-1" /> Отклонить
                  </Button>
                </>
              )}
              {booking.status === 'CONFIRMED' && (
                <>
                  <Button size="sm" variant="outline" onClick={() => {
                    updateBooking(booking.id, { status: 'AWAITING_PAYMENT', paymentStatus: 'AWAITING' });
                    setRefresh(r => r + 1);
                  }}>
                    <CreditCard className="w-3.5 h-3.5 mr-1" /> Запросить оплату
                  </Button>
                  <Button size="sm" onClick={() => setPaymentModal(true)}>
                    Отметить оплаченной
                  </Button>
                </>
              )}
              {booking.status === 'AWAITING_PAYMENT' && (
                <Button size="sm" onClick={() => setPaymentModal(true)}>
                  <CreditCard className="w-3.5 h-3.5 mr-1" /> Отметить оплаченной
                </Button>
              )}
              {booking.status === 'PAID' && (
                <Button size="sm" variant="secondary" onClick={handleComplete}>
                  Завершить
                </Button>
              )}
              {isActive && (
                <Button size="sm" variant="ghost" onClick={handleCancel}>
                  Отменить
                </Button>
              )}
            </div>
          </div>
        )}
      </Card>

      {/* Reject modal */}
      <Modal isOpen={rejectModal} onClose={() => setRejectModal(false)} title="Отклонить бронирование">
        <Textarea
          label="Причина отклонения"
          value={rejectReason}
          onChange={e => setRejectReason(e.target.value)}
          rows={3}
          placeholder="Укажите причину..."
        />
        <div className="flex gap-3 justify-end mt-4">
          <Button variant="secondary" onClick={() => setRejectModal(false)}>Отмена</Button>
          <Button variant="danger" onClick={handleReject}>Отклонить</Button>
        </div>
      </Modal>

      {/* Payment modal */}
      <Modal isOpen={paymentModal} onClose={() => setPaymentModal(false)} title="Отметить как оплаченное">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Способ оплаты</label>
            <select
              value={paymentMethod}
              onChange={e => setPaymentMethod(e.target.value as PaymentMethod)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
            >
              {Object.entries(PAYMENT_METHOD_LABELS).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </div>
          <Textarea
            label="Инструкция по оплате (необязательно)"
            value={paymentInstructions}
            onChange={e => setPaymentInstructions(e.target.value)}
            rows={3}
            placeholder="Реквизиты, ссылка, адрес..."
          />
          <div className="flex gap-3 justify-end">
            <Button variant="secondary" onClick={() => setPaymentModal(false)}>Отмена</Button>
            <Button onClick={handleMarkPaid}>Подтвердить оплату</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
