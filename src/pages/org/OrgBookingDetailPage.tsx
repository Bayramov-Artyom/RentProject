import React from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { getCurrentUser } from '../../lib/auth';
import { getBookingById, getRoomById, getUserById, updateBooking, getMembersByUser } from '../../lib/db';
import { canManageOrg } from '../../lib/permissions';
import { Card, Badge, Button, Modal, Textarea, Select } from '../../components/ui';
import { BOOKING_STATUS_LABELS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from '../../types';
import type { BookingStatus, PaymentMethod } from '../../types';
import { formatDate, formatPrice } from '../../lib/utils';
import { ArrowLeft, Check, X, CreditCard } from 'lucide-react';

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
      <div className="text-center py-16 animate-fade-in">
        <p className="text-[#64748b]">Бронирование не найдено</p>
        <Link to="/org/bookings" className="text-[#1e3a5f] hover:text-[#d4a853] font-semibold mt-2 inline-block">← Назад</Link>
      </div>
    );
  }

  const room = getRoomById(booking.roomId);
  const bookingUser = getUserById(booking.userId);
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
    setRejectModal(false); setRefresh(r => r + 1);
  };

  const handleMarkPaid = () => {
    updateBooking(booking.id, { status: 'PAID', paymentStatus: 'PAID', paymentMethod, paymentInstructions: paymentInstructions || undefined });
    setPaymentModal(false); setRefresh(r => r + 1);
  };

  const handleComplete = () => { updateBooking(booking.id, { status: 'COMPLETED' }); setRefresh(r => r + 1); };
  const handleCancel = () => { updateBooking(booking.id, { status: 'CANCELLED' }); setRefresh(r => r + 1); };

  return (
    <div className="max-w-3xl animate-fade-in">
      <button onClick={() => navigate('/org/bookings')} className="flex items-center gap-1.5 text-sm text-[#64748b] hover:text-[#d4a853] mb-6 transition-colors group">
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
          <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-4 mb-6">
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800 mb-1">Инструкция по оплате</h4>
            <p className="text-sm text-amber-700">{booking.paymentInstructions}</p>
          </div>
        )}

        {booking.rejectionReason && (
          <div className="bg-gradient-to-r from-rose-50 to-red-50 border border-rose-200 rounded-xl p-4 mb-6">
            <h4 className="text-xs font-bold uppercase tracking-wider text-rose-800 mb-1">Причина отклонения</h4>
            <p className="text-sm text-rose-700">{booking.rejectionReason}</p>
          </div>
        )}

        {canManage && (
          <div className="border-t border-[#f4f1ea] pt-6">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#94a3b8] mb-4">Действия</h3>
            <div className="flex flex-wrap gap-2">
              {booking.status === 'PENDING' && (
                <>
                  <Button size="sm" onClick={handleConfirm}><Check className="w-3.5 h-3.5 mr-1" /> Подтвердить</Button>
                  <Button size="sm" variant="danger" onClick={() => setRejectModal(true)}><X className="w-3.5 h-3.5 mr-1" /> Отклонить</Button>
                </>
              )}
              {booking.status === 'CONFIRMED' && (
                <>
                  <Button size="sm" variant="outline" onClick={() => { updateBooking(booking.id, { status: 'AWAITING_PAYMENT', paymentStatus: 'AWAITING' }); setRefresh(r => r + 1); }}>
                    <CreditCard className="w-3.5 h-3.5 mr-1" /> Запросить оплату
                  </Button>
                  <Button size="sm" variant="gold" onClick={() => setPaymentModal(true)}>Отметить оплаченной</Button>
                </>
              )}
              {booking.status === 'AWAITING_PAYMENT' && (
                <Button size="sm" variant="gold" onClick={() => setPaymentModal(true)}>
                  <CreditCard className="w-3.5 h-3.5 mr-1" /> Отметить оплаченной
                </Button>
              )}
              {booking.status === 'PAID' && <Button size="sm" variant="secondary" onClick={handleComplete}>Завершить</Button>}
              {isActive && <Button size="sm" variant="ghost" onClick={handleCancel}>Отменить</Button>}
            </div>
          </div>
        )}
      </Card>

      <Modal isOpen={rejectModal} onClose={() => setRejectModal(false)} title="Отклонить бронирование">
        <Textarea label="Причина отклонения" value={rejectReason} onChange={e => setRejectReason(e.target.value)} rows={3} placeholder="Укажите причину..." />
        <div className="flex gap-3 justify-end mt-5">
          <Button variant="secondary" onClick={() => setRejectModal(false)}>Отмена</Button>
          <Button variant="danger" onClick={handleReject}>Отклонить</Button>
        </div>
      </Modal>

      <Modal isOpen={paymentModal} onClose={() => setPaymentModal(false)} title="Отметить как оплаченное">
        <div className="space-y-4">
          <Select label="Способ оплаты" options={Object.entries(PAYMENT_METHOD_LABELS).map(([v, l]) => ({ value: v, label: l }))} value={paymentMethod} onChange={e => setPaymentMethod(e.target.value as PaymentMethod)} />
          <Textarea label="Инструкция по оплате" value={paymentInstructions} onChange={e => setPaymentInstructions(e.target.value)} rows={3} placeholder="Реквизиты, ссылка, адрес..." />
          <div className="flex gap-3 justify-end">
            <Button variant="secondary" onClick={() => setPaymentModal(false)}>Отмена</Button>
            <Button variant="gold" onClick={handleMarkPaid}>Подтвердить оплату</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
