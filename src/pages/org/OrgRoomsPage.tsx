import React from 'react';
import { Link } from 'react-router-dom';
import { currentUser } from '../../lib/auth';
import { getOrgById, orgRooms, updateRoom, createRoom, uploadEgrn } from '../../lib/db';
import { canEditRooms } from '../../lib/permissions';
import { currentMember } from '../../lib/org';
import { Button, Input, Select, Textarea, Modal } from '../../components/ui';
import { PUBLICATION_STATUS_LABELS, ROOM_TYPE_LABELS, RENT_TYPE_LABELS, VISIBILITY_LABELS } from '../../types';
import type { Organization, Room, RoomType, RentType, RoomVisibility } from '../../types';
import { cn, formatPrice, generateSlug } from '../../lib/utils';
import { Plus, Edit, Power, Eye, ExternalLink, Trash2, ImagePlus, FileCheck2, FileWarning, ShieldCheck } from 'lucide-react';

const MAX_ROOM_PHOTOS = 8;

function pubLabel(room: Room, orgTrusted: boolean): string | null {
  if (room.visibility !== 'PUBLIC') return null;
  if (orgTrusted && room.status === 'ACTIVE') return 'Опубликовано · проверенная орг.';
  if (room.publicationStatus === 'PENDING_REVIEW') return PUBLICATION_STATUS_LABELS.PENDING_REVIEW;
  if (room.publicationStatus === 'APPROVED') return PUBLICATION_STATUS_LABELS.APPROVED;
  if (room.publicationStatus === 'REJECTED') return PUBLICATION_STATUS_LABELS.REJECTED;
  if (!orgTrusted && !room.hasEgrnDocument) return 'Нужна выписка ЕГРН';
  return PUBLICATION_STATUS_LABELS.DRAFT;
}

export default function OrgRoomsPage() {
  const user = currentUser();
  const [showForm, setShowForm] = React.useState(false);
  const [editRoom, setEditRoom] = React.useState<Room | null>(null);
  const [error, setError] = React.useState('');
  const [, setRefresh] = React.useState(0);

  if (!user) return null;
  const member = currentMember(user.id);
  const org = member ? getOrgById(member.organizationId) : undefined;
  if (!org) return null;
  const canManage = canEditRooms(user, org.id);
  const rooms = orgRooms(org.id);

  const changeStatus = (roomId: string, status: 'ACTIVE' | 'INACTIVE') => {
    setError('');
    void updateRoom(roomId, { status }).then(() => setRefresh(r => r + 1)).catch((err: unknown) => {
      setError(err instanceof Error ? err.message : 'Не удалось обновить помещение');
    });
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6 gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-bold text-[#0f1729]">Помещения <span className="text-[#94a3b8] font-normal">({rooms.length})</span></h2>
          {org.trusted && (
            <p className="text-xs text-emerald-700 mt-1 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Проверенная организация — публикация без модерации и без ЕГРН на каждое помещение
            </p>
          )}
        </div>
        {canManage && (
          <Button variant="gold" onClick={() => { setEditRoom(null); setShowForm(true); }}>
            <Plus className="w-4 h-4 mr-1" /> Добавить
          </Button>
        )}
      </div>
      {error && <div className="mb-4 text-sm text-rose-600 bg-rose-50 border border-rose-100 p-2.5 rounded-lg">{error}</div>}

      <div className="space-y-3">
        {rooms.map((room, i) => (
          <div key={room.id} className={`card-premium rounded-xl p-5 animate-fade-in-up stagger-${Math.min(i + 1, 6)}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex-1">
                <Link to={`/rooms/${room.slug}`} className="font-bold text-[#0f1729] hover:text-[#d4a853] transition-colors">{room.name}</Link>
                <div className="text-sm text-[#64748b] mt-1 mb-1">
                  {[
                    room.status === 'ACTIVE' ? 'Активно' : 'Неактивно',
                    VISIBILITY_LABELS[room.visibility],
                    pubLabel(room, org.trusted),
                    ROOM_TYPE_LABELS[room.roomType],
                    `${room.capacity} чел.`,
                  ].filter(Boolean).join(' · ')}
                </div>
                <div className="text-sm text-[#94a3b8] mb-1">{room.address} · {room.openTime || '09:00'}–{room.closeTime || '21:00'}</div>
                <div className="text-sm font-bold text-[#0f1729]">
                  {formatPrice(room.pricePerHour || room.pricePerDay || room.pricePerWeek || room.pricePerMonth || 0)}
                  {room.rentType === 'HOURLY' ? '/час' : room.rentType === 'DAILY' ? '/день' : room.rentType === 'WEEKLY' ? '/нед' : '/мес'}
                </div>
                {room.publicationStatus === 'REJECTED' && room.publicationNote && (
                  <div className="text-xs text-rose-700 mt-2">{room.publicationNote}</div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Link to={`/rooms/${room.slug}`} className="flex items-center gap-1.5 px-3 h-9 rounded-lg text-sm font-medium text-[#1e3a5f] hover:text-[#d4a853] hover:bg-[#f4f1ea] transition-all">
                  <ExternalLink className="w-4 h-4" /> {room.status === 'ACTIVE' ? 'Забронировать' : 'Открыть'}
                </Link>
              {canManage && (
                <>
                  <button onClick={() => { setEditRoom(room); setShowForm(true); }} className="w-9 h-9 flex items-center justify-center rounded-lg text-[#64748b] hover:text-[#1e3a5f] hover:bg-[#f4f1ea] transition-all" title="Редактировать">
                    <Edit className="w-4 h-4" />
                  </button>
                  {room.status === 'ACTIVE' ? (
                    <button onClick={() => changeStatus(room.id, 'INACTIVE')} className="w-9 h-9 flex items-center justify-center rounded-lg text-[#64748b] hover:text-rose-600 hover:bg-rose-50 transition-all" title="Деактивировать">
                      <Power className="w-4 h-4" />
                    </button>
                  ) : (
                    <button onClick={() => changeStatus(room.id, 'ACTIVE')} className="w-9 h-9 flex items-center justify-center rounded-lg text-[#64748b] hover:text-emerald-600 hover:bg-emerald-50 transition-all" title="Активировать">
                      <Eye className="w-4 h-4" />
                    </button>
                  )}
                </>
              )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {rooms.length === 0 && (
        <div className="text-center py-16 animate-fade-in">
          <div className="w-16 h-16 mx-auto mb-4 bg-[var(--surface-muted)] flex items-center justify-center">
            <span className="text-2xl">🏢</span>
          </div>
          <p className="text-[#64748b]">Пока нет помещений</p>
        </div>
      )}

      {showForm && (
        <RoomFormModal
          key={editRoom?.id || 'new'}
          isOpen={showForm}
          onClose={() => setShowForm(false)}
          room={editRoom}
          org={org}
          onSave={() => { setShowForm(false); setRefresh(r => r + 1); }}
        />
      )}
    </div>
  );
}

function RoomFormModal({ isOpen, onClose, room, org, onSave }: {
  isOpen: boolean; onClose: () => void; room: Room | null; org: Organization; onSave: () => void;
}) {
  const [name, setName] = React.useState(room?.name || '');
  const [description, setDescription] = React.useState(room?.description || '');
  const [address, setAddress] = React.useState(room?.address || '');
  const [city, setCity] = React.useState(room?.city || 'Москва');
  const [roomType, setRoomType] = React.useState<RoomType>(room?.roomType || 'MEETING_ROOM');
  const [visibility, setVisibility] = React.useState<RoomVisibility>(room?.visibility || 'PUBLIC');
  const [rentType, setRentType] = React.useState<RentType>(room?.rentType || 'HOURLY');
  const [price, setPrice] = React.useState(String(room?.pricePerHour || room?.pricePerDay || room?.pricePerWeek || room?.pricePerMonth || ''));
  const [capacity, setCapacity] = React.useState(String(room?.capacity || ''));
  const [area, setArea] = React.useState(String(room?.area || ''));
  const [openTime, setOpenTime] = React.useState(room?.openTime || '09:00');
  const [closeTime, setCloseTime] = React.useState(room?.closeTime || '21:00');
  const [photoUrls, setPhotoUrls] = React.useState<string[]>(
    room?.photos?.length ? room.photos.map((photo) => photo.url) : [''],
  );
  const [notApartmentConfirmed, setNotApartmentConfirmed] = React.useState(Boolean(room?.notApartmentConfirmed || org.trusted));
  const [egrnFile, setEgrnFile] = React.useState<File | null>(null);
  const [error, setError] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (room) {
      setName(room.name); setDescription(room.description); setAddress(room.address); setCity(room.city);
      setRoomType(room.roomType); setVisibility(room.visibility); setRentType(room.rentType);
      setPrice(String(room.pricePerHour || room.pricePerDay || room.pricePerWeek || room.pricePerMonth || ''));
      setCapacity(String(room.capacity)); setArea(String(room.area || ''));
      setOpenTime(room.openTime || '09:00'); setCloseTime(room.closeTime || '21:00');
      setPhotoUrls(room.photos?.length ? room.photos.map((photo) => photo.url) : ['']);
      setNotApartmentConfirmed(Boolean(room.notApartmentConfirmed));
      setEgrnFile(null);
    }
  }, [room]);

  const updatePhotoUrl = (index: number, value: string) => {
    setPhotoUrls((current) => current.map((url, i) => (i === index ? value : url)));
  };

  const addPhotoField = () => {
    setPhotoUrls((current) => (current.length >= MAX_ROOM_PHOTOS ? current : [...current, '']));
  };

  const removePhotoField = (index: number) => {
    setPhotoUrls((current) => {
      const next = current.filter((_, i) => i !== index);
      return next.length > 0 ? next : [''];
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault(); setError('');
    if (saving) return;
    if (!name || name.length < 3) { setError('Название должно содержать минимум 3 символа'); return; }
    if (!address) { setError('Укажите адрес'); return; }
    if (!capacity || Number(capacity) < 1) { setError('Укажите вместимость'); return; }
    if (closeTime <= openTime) { setError('Время закрытия должно быть позже времени открытия'); return; }

    const cleanedPhotos = photoUrls.map((url) => url.trim()).filter(Boolean);
    for (const url of cleanedPhotos) {
      if (!/^https?:\/\//i.test(url)) {
        setError('Ссылка на фото должна начинаться с http:// или https://');
        return;
      }
    }

    if (visibility === 'PUBLIC' && !notApartmentConfirmed) {
      setError('Для публичного объявления подтвердите, что объект не является квартирой');
      return;
    }
    if (visibility === 'PUBLIC' && !org.trusted && !room?.hasEgrnDocument && !egrnFile) {
      setError('Приложите выписку из ЕГРН — объявление уйдёт на модерацию администратору площадки');
      return;
    }

    const priceNum = Number(price) || 0;
    const priceData: Partial<Room> = {};
    if (rentType === 'HOURLY') priceData.pricePerHour = priceNum;
    else if (rentType === 'DAILY') priceData.pricePerDay = priceNum;
    else if (rentType === 'WEEKLY') priceData.pricePerWeek = priceNum;
    else priceData.pricePerMonth = priceNum;

    const roomData = {
      organizationId: org.id, name, slug: room?.slug || generateSlug(name), description, address, city,
      capacity: Number(capacity), area: area ? Number(area) : null, roomType, visibility, rentType,
      ...priceData, currency: 'RUB', openTime, closeTime,
      status: (visibility === 'PUBLIC' && !org.trusted ? 'INACTIVE' : 'ACTIVE') as 'ACTIVE' | 'INACTIVE',
      notApartmentConfirmed,
      photos: cleanedPhotos.map((url, sortOrder) => ({
        id: Math.random().toString(36),
        roomId: room?.id || '',
        url,
        sortOrder,
        createdAt: new Date().toISOString(),
      })),
    };
    setSaving(true);
    void (async () => {
      try {
        const saved = room
          ? await updateRoom(room.id, roomData)
          : await createRoom(roomData);
        const roomId = saved?.id || room?.id;
        if (roomId && egrnFile) {
          await uploadEgrn(roomId, egrnFile, notApartmentConfirmed);
        }
        onSave();
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Не удалось сохранить помещение');
        setSaving(false);
      }
    })();
  };

  const priceLabel = rentType === 'HOURLY' ? 'Цена за час (₽)' : rentType === 'DAILY' ? 'Цена за день (₽)' : rentType === 'WEEKLY' ? 'Цена за неделю (₽)' : 'Цена за месяц (₽)';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={room ? 'Редактировать помещение' : 'Новое помещение'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input label="Название" value={name} onChange={e => setName(e.target.value)} required />
        <Textarea label="Описание" value={description} onChange={e => setDescription(e.target.value)} rows={3} />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Адрес" value={address} onChange={e => setAddress(e.target.value)} required />
          <Input label="Город" value={city} onChange={e => setCity(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Select label="Тип помещения" options={Object.entries(ROOM_TYPE_LABELS).map(([v, l]) => ({ value: v, label: l }))} value={roomType} onChange={e => setRoomType(e.target.value as RoomType)} />
          <Select label="Видимость" options={Object.entries(VISIBILITY_LABELS).map(([v, l]) => ({ value: v, label: l }))} value={visibility} onChange={e => setVisibility(e.target.value as RoomVisibility)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Select label="Тип аренды" options={Object.entries(RENT_TYPE_LABELS).map(([v, l]) => ({ value: v, label: l }))} value={rentType} onChange={e => setRentType(e.target.value as RentType)} />
          <Input label={priceLabel} type="number" value={price} onChange={e => setPrice(e.target.value)} min={0} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input label="Вместимость" type="number" value={capacity} onChange={e => setCapacity(e.target.value)} min={1} required />
          <Input label="Площадь (м²)" type="number" value={area} onChange={e => setArea(e.target.value)} min={0} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input label="Открыто с" type="time" value={openTime} onChange={e => setOpenTime(e.target.value)} required />
          <Input label="До" type="time" value={closeTime} onChange={e => setCloseTime(e.target.value)} required />
        </div>
        <p className="text-xs text-[#94a3b8] -mt-2">Эти часы определяют доступные слоты при бронировании</p>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <label className="text-sm font-medium text-[#334155]">Фотографии</label>
            <span className="text-xs text-[#94a3b8]">{photoUrls.filter((url) => url.trim()).length}/{MAX_ROOM_PHOTOS}</span>
          </div>
          {photoUrls.map((url, index) => (
            <div key={index} className={cn('flex gap-2', index === 0 ? 'items-end' : 'items-center')}>
              <div className="flex-1">
                <Input
                  label={index === 0 ? 'URL фото' : undefined}
                  value={url}
                  onChange={(e) => updatePhotoUrl(index, e.target.value)}
                  placeholder={`https://... (фото ${index + 1})`}
                />
              </div>
              <button
                type="button"
                onClick={() => removePhotoField(index)}
                className="w-10 h-10 flex-shrink-0 flex items-center justify-center rounded-lg text-rose-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                title="Удалить фото"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          {photoUrls.length < MAX_ROOM_PHOTOS && (
            <button type="button" onClick={addPhotoField} className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1e3a5f] hover:text-[#d4a853] transition-colors">
              <ImagePlus className="w-4 h-4" /> Добавить ещё фото
            </button>
          )}
        </div>

        {visibility === 'PUBLIC' && (
          <div className="rounded-xl border border-[#e8e4dc] bg-[#faf8f3] p-4 space-y-3">
            <div className="flex items-start gap-2">
              {org.trusted || room?.egrnVerified
                ? <FileCheck2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                : <FileWarning className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />}
              <div>
                <div className="text-sm font-semibold text-[#0f1729]">Публикация и ЕГРН</div>
                <p className="text-xs text-[#64748b] mt-1">
                  {org.trusted
                    ? 'Организация проверенная: можно публиковать без выписки на каждое помещение. Администраторы площадки всё равно видят объявления.'
                    : 'После загрузки выписки объявление уйдёт на модерацию администратору площадки и появится в каталоге только после одобрения.'}
                </p>
              </div>
            </div>
            <label className="flex items-start gap-2 text-sm text-[#475569] cursor-pointer">
              <input
                type="checkbox"
                className="mt-1"
                checked={notApartmentConfirmed}
                onChange={(e) => setNotApartmentConfirmed(e.target.checked)}
              />
              <span>Подтверждаю, что объект недвижимости не является квартирой</span>
            </label>
            {!org.trusted && (
              <div>
                <label className="block text-sm font-medium text-[#334155] mb-1.5">Выписка из ЕГРН (PDF / JPG / PNG)</label>
                <input
                  type="file"
                  accept=".pdf,image/png,image/jpeg,image/webp"
                  onChange={(e) => setEgrnFile(e.target.files?.[0] || null)}
                  className="block w-full text-sm text-[#64748b] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-[#0f1729] file:text-white file:text-sm file:font-medium hover:file:bg-[#1e3a5f]"
                />
                {room?.hasEgrnDocument && !egrnFile && (
                  <p className="text-xs text-emerald-700 mt-1.5">Загружено: {room.egrnFileName || 'документ ЕГРН'}</p>
                )}
              </div>
            )}
          </div>
        )}

        {error && <div className="text-sm text-rose-600 bg-rose-50 border border-rose-100 p-2.5 rounded-lg">{error}</div>}
        <div className="flex gap-3 justify-end pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Отмена</Button>
          <Button type="submit" variant="gold" disabled={saving}>{saving ? 'Сохранение...' : room ? 'Сохранить' : 'Создать'}</Button>
        </div>
      </form>
    </Modal>
  );
}
