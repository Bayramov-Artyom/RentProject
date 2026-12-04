import React from 'react';
import type { Booking, User } from '../../types';
import {
  claimChat,
  bookingMessages,
  getUserById,
  pollBookingChat,
  sendBookingMsg,
} from '../../lib/db';
import { canEditBookings } from '../../lib/permissions';
import { Button } from '../ui';
import { formatDate } from '../../lib/utils';
import { MessageCircle, Send } from 'lucide-react';

interface BookingChatProps {
  booking: Booking;
  user: User;
  onChange?: () => void;
}

export function BookingChat({ booking, user, onChange }: BookingChatProps) {
  const [text, setText] = React.useState('');
  const [error, setError] = React.useState('');
  const [sending, setSending] = React.useState(false);
  const [busyClaim, setBusyClaim] = React.useState(false);
  const bottomRef = React.useRef<HTMLDivElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);
  const stickToBottom = React.useRef(true);

  const messages = bookingMessages(booking.id);
  const isOrgSide = canEditBookings(user, booking.organizationId);
  const claimedBy = booking.chatClaimedBy;
  const claimedByMe = claimedBy === user.id;
  const claimedByOther = Boolean(claimedBy && claimedBy !== user.id);
  const claimer = claimedBy ? getUserById(claimedBy) : undefined;
  const needsAttention = isOrgSide && !claimedBy;

  React.useEffect(() => {
    if (!stickToBottom.current) return;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const lastCreatedAt = React.useRef<string | undefined>(undefined);
  lastCreatedAt.current = messages[messages.length - 1]?.createdAt;

  React.useEffect(() => {
    const tick = () => {
      void pollBookingChat(booking.id, lastCreatedAt.current).catch(() => undefined);
    };
    const id = window.setInterval(tick, 2500);
    return () => window.clearInterval(id);
  }, [booking.id]);

  const onScroll = () => {
    const el = listRef.current;
    if (!el) return;
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
  };

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    setError('');
    stickToBottom.current = true;
    void sendBookingMsg(booking.id, text.trim())
      .then(() => {
        setText('');
        onChange?.();
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Не удалось отправить'))
      .finally(() => setSending(false));
  };

  const toggleClaim = (claim: boolean) => {
    setBusyClaim(true);
    setError('');
    void claimChat(booking.id, claim)
      .then(() => onChange?.())
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Не удалось обновить статус'))
      .finally(() => setBusyClaim(false));
  };

  return (
    <div className="rounded-xl border border-[#e8e4dc] bg-white overflow-hidden">
      <div className="px-4 py-3 border-b border-[#e8e4dc] bg-[#faf8f3] flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#0f1729]">
          <MessageCircle className="w-4 h-4 text-[#d6c093]" />
          Переписка по заявке
        </div>
        {isOrgSide && (
          <div className="flex items-center gap-2">
            {needsAttention && (
              <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-1 rounded-lg">
                Требует ответа
              </span>
            )}
            {claimedByMe && (
              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-lg">
                В работе у вас
              </span>
            )}
            {claimedByOther && (
              <span className="text-[11px] font-semibold text-[#64748b] bg-[#f4f1ea] border border-[#e8e4dc] px-2 py-1 rounded-lg">
                В работе: {claimer?.name || 'админ'}
              </span>
            )}
            {!claimedBy ? (
              <Button type="button" size="sm" variant="gold" disabled={busyClaim} onClick={() => toggleClaim(true)}>
                Взять в работу
              </Button>
            ) : claimedByMe ? (
              <Button type="button" size="sm" variant="secondary" disabled={busyClaim} onClick={() => toggleClaim(false)}>
                Снять «в работе»
              </Button>
            ) : null}
          </div>
        )}
      </div>

      <div ref={listRef} onScroll={onScroll} className="h-64 overflow-y-auto p-4 space-y-3 bg-white">
        {messages.length === 0 && (
          <p className="text-sm text-[#94a3b8] text-center py-8">
            {isOrgSide ? 'Клиент ещё не писал. Можно написать первым.' : 'Напишите администратору организации по этой заявке'}
          </p>
        )}
        {messages.map((message) => {
          const mine = message.senderId === user.id;
          const sender = getUserById(message.senderId);
          return (
            <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] rounded-xl px-3 py-2 text-sm ${mine ? 'bg-[#0f1729] text-white' : 'bg-[#f4f1ea] text-[#0f1729]'}`}>
                <div className={`text-[10px] mb-1 ${mine ? 'text-white/60' : 'text-[#94a3b8]'}`}>
                  {mine ? 'Вы' : sender?.name || 'Участник'} · {formatDate(message.createdAt, 'dd.MM HH:mm')}
                </div>
                <div className="whitespace-pre-wrap break-words">{message.body}</div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={send} className="p-3 border-t border-[#e8e4dc] flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={isOrgSide ? 'Ответить клиенту…' : 'Спросить у администратора…'}
          className="flex-1 px-3 py-2 rounded-lg border border-[#e8e4dc] bg-[#faf8f3] text-sm focus:outline-none focus:border-[#d6c093]"
          maxLength={2000}
        />
        <Button type="submit" variant="gold" disabled={sending || !text.trim()}>
          <Send className="w-4 h-4" />
        </Button>
      </form>
      {error && <div className="px-3 pb-3 text-xs text-rose-600">{error}</div>}
    </div>
  );
}
