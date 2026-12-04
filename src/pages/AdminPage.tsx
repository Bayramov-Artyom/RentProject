import React from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { currentUser } from '../lib/auth';
import {
  getOrganizations,
  getRooms,
  getOrgById,
  getBookings,
  getReviews,
  getUserById,
  getUsers,
  getNotifications,
  reviewPublication,
  setOrgTrusted,
  beginTotpSetup,
  confirmTotpSetup,
  disableTotpSetup,
  deleteRoom,
  deleteOrganization,
  deleteReview,
  deleteBooking,
  deleteNotification,
  deleteUser,
  hideReview,
  setUserBlocked,
} from '../lib/db';
import { isSiteAdmin } from '../lib/permissions';
import { setCurrentOrg } from '../lib/org';
import { Badge, Button, Card, Input } from '../components/ui';
import { BOOKING_STATUS_LABELS, ENTITY_TYPE_LABELS, PUBLICATION_STATUS_LABELS, ROOM_TYPE_LABELS, VISIBILITY_LABELS } from '../types';
import type { Room } from '../types';
import { CheckCircle2, XCircle, FileText, Building, Shield, ExternalLink, Trash2 } from 'lucide-react';
import { formatDate, formatPrice } from '../lib/utils';

export default function AdminPage() {
  const user = currentUser();
  const navigate = useNavigate();
  const [, setRefresh] = React.useState(0);
  const [error, setError] = React.useState('');
  const [noteByRoom, setNoteByRoom] = React.useState<Record<string, string>>({});
  const [busy, setBusy] = React.useState('');
  const [totpSetup, setTotpSetup] = React.useState<{ secret: string; qrDataUrl: string } | null>(null);
  const [totpCode, setTotpCode] = React.useState('');
  const [totpMessage, setTotpMessage] = React.useState('');

  if (!user) return <Navigate to="/login" replace />;
  if (!isSiteAdmin(user)) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="text-xl font-bold text-[#0f1729] mb-2">Доступ ограничен</h1>
        <p className="text-[#64748b]">Раздел только для администраторов площадки</p>
      </div>
    );
  }

  const orgs = getOrganizations().sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  const allRooms = getRooms().slice().sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  const publicRooms = allRooms.filter((room) => room.visibility === 'PUBLIC');
  const pending = publicRooms.filter((room) => room.publicationStatus === 'PENDING_REVIEW');
  const published = publicRooms.filter((room) => room.status === 'ACTIVE' && room.publicationStatus === 'APPROVED');
  const bookings = getBookings().slice().sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const reviews = getReviews().slice().sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const users = getUsers().slice().sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  const notifications = getNotifications().slice().sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const openOrg = (orgId: string, path = '/org') => {
    setCurrentOrg(orgId);
    navigate(path);
  };

  const run = async (key: string, action: () => Promise<unknown>) => {
    setError('');
    setBusy(key);
    try {
      await action();
      setRefresh((n) => n + 1);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Ошибка');
    } finally {
      setBusy('');
    }
  };

  const downloadEgrn = (room: Room) => {
    const token = localStorage.getItem('rentslot_token');
    void (async () => {
      try {
        const response = await fetch(`/api/rooms/${room.id}/egrn`, {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (!response.ok) throw new Error('Не удалось скачать выписку');
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = room.egrnFileName || 'egrn.pdf';
        a.click();
        URL.revokeObjectURL(url);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Не удалось скачать выписку');
      }
    })();
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="mb-8">
        <div className="accent-line mb-3" />
        <h1 className="text-2xl font-bold text-[#0f1729]">Админ площадки</h1>
        <p className="text-sm text-[#64748b] mt-1">
          Полный доступ к модерации и безвозвратному удалению организаций, помещений, заявок, отзывов, пользователей и уведомлений.
        </p>
      </div>

      {error && <div className="mb-4 text-sm text-rose-600 bg-rose-50 border border-rose-100 p-2.5">{error}</div>}

      <Card className="p-5 mb-8" premium>
        <div className="flex items-start gap-3 mb-4">
          <Shield className="w-5 h-5 text-[#d6c093] mt-0.5 shrink-0" />
          <div>
            <h2 className="font-bold text-[#0f1729]">Двухфакторная аутентификация (TOTP)</h2>
            <p className="text-sm text-[#64748b] mt-1">
              {user.totpEnabled
                ? 'Включена: при входе нужен код из приложения на телефоне.'
                : 'Пока выключена. Включите её, чтобы вход админа площадки требовал код из приложения.'}
            </p>
          </div>
        </div>

        {totpMessage && (
          <div className="mb-3 text-sm text-emerald-700 bg-emerald-50 border border-emerald-100 p-2.5">{totpMessage}</div>
        )}

        {!user.totpEnabled && !totpSetup && (
          <Button
            type="button"
            variant="gold"
            disabled={busy === 'totp-start'}
            onClick={() => run('totp-start', async () => {
              setTotpMessage('');
              const setup = await beginTotpSetup();
              setTotpSetup({ secret: setup.secret, qrDataUrl: setup.qrDataUrl });
              setTotpCode('');
            })}
          >
            Показать QR для настройки
          </Button>
        )}

        {!user.totpEnabled && totpSetup && (
          <div className="space-y-4 max-w-md">
            <img src={totpSetup.qrDataUrl} alt="QR-код TOTP" className="w-60 h-60 border border-[#e8e4dc] bg-white" />
            <p className="text-xs text-[#64748b] break-all">
              Секрет (если сканер недоступен): <span className="font-mono text-[#0f1729]">{totpSetup.secret}</span>
            </p>
            <Input
              id="totp-confirm"
              label="Код из приложения"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="gold"
                disabled={busy === 'totp-confirm' || totpCode.length !== 6}
                onClick={() => run('totp-confirm', async () => {
                  await confirmTotpSetup(totpCode);
                  setTotpSetup(null);
                  setTotpCode('');
                  setTotpMessage('TOTP включён. При следующем входе потребуется код.');
                })}
              >
                Подтвердить и включить
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => { setTotpSetup(null); setTotpCode(''); }}
              >
                Отмена
              </Button>
            </div>
          </div>
        )}

        {user.totpEnabled && (
          <div className="space-y-3 max-w-sm">
            <Input
              id="totp-disable"
              label="Код для отключения"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
            />
            <Button
              type="button"
              variant="danger"
              disabled={busy === 'totp-disable' || totpCode.length !== 6}
              onClick={() => run('totp-disable', async () => {
                await disableTotpSetup(totpCode);
                setTotpCode('');
                setTotpSetup(null);
                setTotpMessage('TOTP отключён.');
              })}
            >
              Отключить TOTP
            </Button>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        {[
          { label: 'На модерации', value: pending.length },
          { label: 'Опубликовано', value: published.length },
          { label: 'Проверенных орг.', value: orgs.filter((o) => o.trusted).length },
        ].map((stat) => (
          <Card key={stat.label} className="p-4" premium>
            <div className="text-2xl font-bold text-[#0f1729]">{stat.value}</div>
            <div className="text-xs text-[#94a3b8] mt-1">{stat.label}</div>
          </Card>
        ))}
      </div>

      <section className="mb-10">
        <h2 className="text-lg font-bold text-[#0f1729] mb-4">Заявки на публикацию</h2>
        <div className="space-y-3">
          {pending.map((room) => {
            const org = getOrgById(room.organizationId);
            return (
              <div key={room.id} className="card-premium rounded-xl p-5">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap mb-2">
                      <Link to={`/rooms/${room.slug}`} className="font-bold text-[#0f1729] hover:text-[#d6c093]">{room.name}</Link>
                      <Badge variant="orange">{PUBLICATION_STATUS_LABELS.PENDING_REVIEW}</Badge>
                    </div>
                    <div className="text-sm text-[#64748b] space-y-1">
                      <div>{org?.name} · {org ? ENTITY_TYPE_LABELS[org.entityType] : ''} · {ROOM_TYPE_LABELS[room.roomType]}</div>
                      <div>{room.address}, {room.city}</div>
                      <div>Часы: {room.openTime}–{room.closeTime}</div>
                      <div>ЕГРН: {room.hasEgrnDocument ? (room.egrnFileName || 'загружен') : 'нет файла'}</div>
                    </div>
                    <textarea
                      value={noteByRoom[room.id] || ''}
                      onChange={(e) => setNoteByRoom((prev) => ({ ...prev, [room.id]: e.target.value }))}
                      placeholder="Комментарий к решению (необязательно)"
                      rows={2}
                      className="mt-3 w-full max-w-xl px-3 py-2 text-sm rounded-lg border border-[#e8e4dc] bg-[#faf8f3]"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {room.hasEgrnDocument && (
                      <Button type="button" variant="secondary" onClick={() => downloadEgrn(room)}>
                        <FileText className="w-4 h-4 mr-1" /> ЕГРН
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="gold"
                      disabled={busy === `approve-${room.id}`}
                      onClick={() => run(`approve-${room.id}`, () => reviewPublication(room.id, 'APPROVE', noteByRoom[room.id]))}
                    >
                      <CheckCircle2 className="w-4 h-4 mr-1" /> Одобрить
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      disabled={busy === `reject-${room.id}`}
                      onClick={() => run(`reject-${room.id}`, () => reviewPublication(room.id, 'REJECT', noteByRoom[room.id]))}
                    >
                      <XCircle className="w-4 h-4 mr-1" /> Отклонить
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
          {pending.length === 0 && <p className="text-sm text-[#94a3b8]">Нет заявок на модерации</p>}
        </div>
      </section>

      <section className="mb-10">
        <h2 className="text-lg font-bold text-[#0f1729] mb-4">Все помещения</h2>
        <div className="space-y-2">
          {allRooms.map((room) => {
            const org = getOrgById(room.organizationId);
            return (
              <div key={room.id} className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border border-[#e8e4dc] bg-white px-4 py-3">
                <div className="min-w-0">
                  <div className="font-medium text-[#0f1729] truncate">{room.name}</div>
                  <div className="text-xs text-[#94a3b8]">
                    {org?.name} · {VISIBILITY_LABELS[room.visibility]} · {PUBLICATION_STATUS_LABELS[room.publicationStatus]}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link to={`/rooms/${room.slug}`} className="inline-flex items-center gap-1 text-sm text-[#1e3a5f] hover:text-[#d6c093]">
                    <ExternalLink className="w-3.5 h-3.5" /> Карточка
                  </Link>
                  <Button type="button" variant="secondary" onClick={() => openOrg(room.organizationId, '/org/rooms')}>
                    Редактировать в орг.
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    disabled={busy === `del-${room.id}`}
                    onClick={() => {
                      if (!window.confirm(`Удалить помещение «${room.name}» безвозвратно?`)) return;
                      void run(`del-${room.id}`, () => deleteRoom(room.id));
                    }}
                  >
                    <Trash2 className="w-4 h-4 mr-1" /> Удалить
                  </Button>
                </div>
              </div>
            );
          })}
          {allRooms.length === 0 && <p className="text-sm text-[#94a3b8]">Помещений нет</p>}
        </div>
      </section>

      <section className="mb-10">
        <h2 className="text-lg font-bold text-[#0f1729] mb-4">Заявки (последние 30)</h2>
        <div className="space-y-2">
          {bookings.slice(0, 30).map((booking) => {
            const room = getRooms().find((r) => r.id === booking.roomId);
            const client = getUserById(booking.userId);
            return (
              <div key={booking.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border border-[#e8e4dc] bg-white px-4 py-3">
                <div className="min-w-0 text-sm">
                  <div className="font-medium text-[#0f1729]">{room?.name || 'Помещение'} · {formatPrice(booking.totalPrice)}</div>
                  <div className="text-xs text-[#94a3b8]">
                    {client?.name || 'Клиент'} · {formatDate(booking.startsAt)} — {formatDate(booking.endsAt)}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant={booking.status === 'PENDING' ? 'yellow' : booking.status === 'PAID' ? 'green' : booking.status === 'REJECTED' || booking.status === 'CANCELLED' ? 'red' : 'gray'}>
                    {BOOKING_STATUS_LABELS[booking.status]}
                  </Badge>
                  <Button type="button" variant="secondary" onClick={() => openOrg(booking.organizationId, `/org/bookings/${booking.id}`)}>
                    Открыть
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    disabled={busy === `bdel-${booking.id}`}
                    onClick={() => {
                      if (!window.confirm('Удалить заявку и связанный чат/отзыв безвозвратно?')) return;
                      void run(`bdel-${booking.id}`, () => deleteBooking(booking.id));
                    }}
                  >
                    <Trash2 className="w-4 h-4 mr-1" /> Удалить
                  </Button>
                </div>
              </div>
            );
          })}
          {bookings.length === 0 && <p className="text-sm text-[#94a3b8]">Заявок нет</p>}
        </div>
      </section>

      <section className="mb-10">
        <h2 className="text-lg font-bold text-[#0f1729] mb-4">Отзывы</h2>
        <div className="space-y-2">
          {reviews.slice(0, 40).map((review) => {
            const room = getRooms().find((r) => r.id === review.roomId);
            const author = getUserById(review.userId);
            return (
              <div key={review.id} className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 border border-[#e8e4dc] bg-white px-4 py-3">
                <div className="min-w-0 text-sm">
                  <div className="font-medium text-[#0f1729]">{room?.name || 'Помещение'} · {review.rating}/5 {review.hidden ? '· скрыт' : ''}</div>
                  <div className="text-xs text-[#94a3b8] mb-1">{author?.name || 'Пользователь'} · {formatDate(review.createdAt)}</div>
                  <div className="text-[#475569]">{review.text || '—'}</div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    type="button"
                    variant={review.hidden ? 'secondary' : 'ghost'}
                    disabled={busy === `rev-${review.id}`}
                    onClick={() => run(`rev-${review.id}`, () => hideReview(review.id, !review.hidden))}
                  >
                    {review.hidden ? 'Показать' : 'Скрыть'}
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    disabled={busy === `rdel-${review.id}`}
                    onClick={() => {
                      if (!window.confirm('Удалить отзыв из базы безвозвратно?')) return;
                      void run(`rdel-${review.id}`, () => deleteReview(review.id));
                    }}
                  >
                    <Trash2 className="w-4 h-4 mr-1" /> Удалить
                  </Button>
                </div>
              </div>
            );
          })}
          {reviews.length === 0 && <p className="text-sm text-[#94a3b8]">Отзывов нет</p>}
        </div>
      </section>

      <section className="mb-10">
        <h2 className="text-lg font-bold text-[#0f1729] mb-4">Пользователи</h2>
        <div className="space-y-2">
          {users.map((u) => (
            <div key={u.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border border-[#e8e4dc] bg-white px-4 py-3">
              <div className="min-w-0 text-sm">
                <div className="font-medium text-[#0f1729]">{u.name} {u.role === 'GLOBAL_ADMIN' ? '· суперадмин' : ''}</div>
                <div className="text-xs text-[#94a3b8]">{u.email || '—'}{u.blocked ? ' · заблокирован' : ''}</div>
              </div>
              {u.role !== 'GLOBAL_ADMIN' && u.id !== user.id && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant={u.blocked ? 'secondary' : 'ghost'}
                    disabled={busy === `block-${u.id}`}
                    onClick={() => run(`block-${u.id}`, () => setUserBlocked(u.id, !u.blocked))}
                  >
                    {u.blocked ? 'Разблокировать' : 'Заблокировать'}
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    disabled={busy === `udel-${u.id}`}
                    onClick={() => {
                      if (!window.confirm(`Удалить пользователя «${u.name}» и все связанные данные (организации, заявки, отзывы) безвозвратно?`)) return;
                      void run(`udel-${u.id}`, () => deleteUser(u.id));
                    }}
                  >
                    <Trash2 className="w-4 h-4 mr-1" /> Удалить
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="mb-10">
        <h2 className="text-lg font-bold text-[#0f1729] mb-4">Уведомления площадки (последние 20)</h2>
        <div className="space-y-2">
          {notifications.slice(0, 20).map((n) => {
            const target = getUserById(n.userId);
            return (
              <div key={n.id} className="border border-[#e8e4dc] bg-white px-4 py-3 text-sm flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-medium text-[#0f1729]">{n.title}</div>
                  <div className="text-xs text-[#94a3b8] mb-1">{target?.name || n.userId} · {formatDate(n.createdAt)}{n.readAt ? '' : ' · непрочитано'}</div>
                  <div className="text-[#475569]">{n.message}</div>
                </div>
                <Button
                  type="button"
                  variant="danger"
                  disabled={busy === `ndel-${n.id}`}
                  onClick={() => {
                    if (!window.confirm('Удалить уведомление?')) return;
                    void run(`ndel-${n.id}`, () => deleteNotification(n.id));
                  }}
                >
                  <Trash2 className="w-4 h-4 mr-1" /> Удалить
                </Button>
              </div>
            );
          })}
          {notifications.length === 0 && <p className="text-sm text-[#94a3b8]">Уведомлений нет</p>}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-bold text-[#0f1729] mb-4">Организации</h2>
        <div className="space-y-3">
          {orgs.map((org) => (
            <div key={org.id} className="card-premium p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-[var(--btn-bg)] text-[var(--btn-fg)] border border-[var(--btn-border)] flex items-center justify-center">
                  <Building className="w-5 h-5 text-[#d6c093]" />
                </div>
                <div>
                  <div className="font-bold text-[#0f1729]">{org.name}</div>
                  <div className="text-xs text-[#94a3b8]">{ENTITY_TYPE_LABELS[org.entityType]} · помещений: {getRooms().filter((r) => r.organizationId === org.id).length}</div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {org.trusted && <span className="text-xs font-medium text-emerald-700">Проверенная</span>}
                <Button type="button" variant="secondary" onClick={() => openOrg(org.id, '/org')}>
                  Кабинет орг.
                </Button>
                <Button
                  type="button"
                  variant={org.trusted ? 'secondary' : 'gold'}
                  disabled={busy === `trust-${org.id}`}
                  onClick={() => run(`trust-${org.id}`, () => setOrgTrusted(org.id, !org.trusted))}
                >
                  {org.trusted ? 'Снять проверку' : 'Отметить проверенной'}
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  disabled={busy === `odel-${org.id}`}
                  onClick={() => {
                    if (!window.confirm(`Удалить организацию «${org.name}» со всеми помещениями и заявками?`)) return;
                    void run(`odel-${org.id}`, () => deleteOrganization(org.id));
                  }}
                >
                  <Trash2 className="w-4 h-4 mr-1" /> Удалить
                </Button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
