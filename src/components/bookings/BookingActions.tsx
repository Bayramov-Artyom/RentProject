import React from 'react';
import type { Booking, PaymentMethod, User } from '../../types';
import { PAYMENT_METHOD_LABELS } from '../../types';
import {
  confirmBooking, rejectBooking, requestPayment, markBookingPaid, completeBooking, cancelBookingByOrg,
  canCompleteBooking, isBookingActive, type ActionResult,
} from '../../lib/booking';
import { formatPrice } from '../../lib/utils';
import { Button, Modal, Select, Textarea } from '../ui';
import { Check, X, CreditCard } from 'lucide-react';

const paymentMethodOptions = Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => ({ value, label }));

interface BookingActionsProps {
  booking: Booking;
  user: User;
  onChange: () => void;
}

export function BookingActions({ booking, user, onChange }: BookingActionsProps) {
  const [modal, setModal] = React.useState<'reject' | 'payment' | 'paid' | null>(null);
  const [rejectReason, setRejectReason] = React.useState('');
  const [paymentMethod, setPaymentMethod] = React.useState<PaymentMethod>(booking.paymentMethod || 'BANK_TRANSFER');
  const [paymentInstructions, setPaymentInstructions] = React.useState(booking.paymentInstructions || '');
  const [error, setError] = React.useState('');
  const [pending, setPending] = React.useState(false);
  const pendingRef = React.useRef(false);

  if (!isBookingActive(booking)) return null;

  const needsPayment = booking.totalPrice > 0;

  const run = (result: Promise<ActionResult>) => {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    void result.then((resolved) => {
      if (!resolved.success) { setError(resolved.error || 'Не удалось выполнить действие'); return; }
      setError('');
      setModal(null);
      onChange();
    }).catch((err: unknown) => {
      setError(err instanceof Error ? err.message : 'Не удалось выполнить действие');
    }).finally(() => {
      pendingRef.current = false;
      setPending(false);
    });
  };

  const openModal = (name: 'reject' | 'payment' | 'paid') => { setError(''); setModal(name); };
  const closeModal = () => { setError(''); setModal(null); };

  const errorBox = error && (
    <div className="text-sm text-rose-600 bg-rose-50 border border-rose-100 p-2.5 rounded-lg">{error}</div>
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {booking.status === 'PENDING' && (
          <>
            <Button size="sm" disabled={pending} onClick={() => run(confirmBooking(user, booking.id))}>
              <Check className="w-3.5 h-3.5 mr-1" /> Подтвердить
            </Button>
            {needsPayment && (
              <Button size="sm" variant="outline" disabled={pending} onClick={() => openModal('payment')}>
                <CreditCard className="w-3.5 h-3.5 mr-1" /> Подтвердить и запросить оплату
              </Button>
            )}
            <Button size="sm" variant="danger" disabled={pending} onClick={() => openModal('reject')}>
              <X className="w-3.5 h-3.5 mr-1" /> Отклонить
            </Button>
          </>
        )}
        {booking.status === 'CONFIRMED' && needsPayment && (
          <>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => openModal('payment')}>
              <CreditCard className="w-3.5 h-3.5 mr-1" /> Запросить оплату
            </Button>
            <Button size="sm" variant="gold" disabled={pending} onClick={() => openModal('paid')}>Отметить оплаченной</Button>
          </>
        )}
        {booking.status === 'AWAITING_PAYMENT' && (
          <Button size="sm" variant="gold" disabled={pending} onClick={() => openModal('paid')}>
            <CreditCard className="w-3.5 h-3.5 mr-1" /> Отметить оплаченной
          </Button>
        )}
        {canCompleteBooking(booking) && (
          <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(completeBooking(user, booking.id))}>Завершить</Button>
        )}
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(cancelBookingByOrg(user, booking.id))}>Отменить</Button>
      </div>
      {!modal && errorBox}

      <Modal isOpen={modal === 'reject'} onClose={closeModal} title="Отклонить заявку">
        <Textarea label="Причина отклонения" value={rejectReason} onChange={e => setRejectReason(e.target.value)} rows={3} placeholder="Укажите причину..." />
        <div className="mt-4">{errorBox}</div>
        <div className="flex gap-3 justify-end mt-4">
          <Button variant="secondary" onClick={closeModal}>Отмена</Button>
          <Button variant="danger" disabled={pending} onClick={() => run(rejectBooking(user, booking.id, rejectReason))}>Отклонить</Button>
        </div>
      </Modal>

      <Modal isOpen={modal === 'payment'} onClose={closeModal} title="Запросить оплату">
        <div className="space-y-4">
          <p className="text-sm text-[#475569]">
            Сумма к оплате: <span className="font-bold text-[#0f1729]">{formatPrice(booking.totalPrice)}</span>.
            Арендатор увидит способ и инструкцию в своей заявке и получит уведомление.
          </p>
          <Select label="Способ оплаты" options={paymentMethodOptions} value={paymentMethod} onChange={e => setPaymentMethod(e.target.value as PaymentMethod)} />
          <Textarea label="Инструкция по оплате" value={paymentInstructions} onChange={e => setPaymentInstructions(e.target.value)} rows={3} placeholder="Реквизиты, ссылка на оплату, адрес кассы..." />
          {errorBox}
          <div className="flex gap-3 justify-end">
            <Button variant="secondary" onClick={closeModal}>Отмена</Button>
            <Button variant="gold" disabled={pending} onClick={() => run(requestPayment(user, booking.id, paymentMethod, paymentInstructions))}>Запросить оплату</Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={modal === 'paid'} onClose={closeModal} title="Отметить как оплаченную">
        <div className="space-y-4">
          <p className="text-sm text-[#475569]">
            Подтвердите, что оплата <span className="font-bold text-[#0f1729]">{formatPrice(booking.totalPrice)}</span> получена.
          </p>
          <Select label="Способ оплаты" options={paymentMethodOptions} value={paymentMethod} onChange={e => setPaymentMethod(e.target.value as PaymentMethod)} />
          {errorBox}
          <div className="flex gap-3 justify-end">
            <Button variant="secondary" onClick={closeModal}>Отмена</Button>
            <Button variant="gold" disabled={pending} onClick={() => run(markBookingPaid(user, booking.id, paymentMethod))}>Подтвердить оплату</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
