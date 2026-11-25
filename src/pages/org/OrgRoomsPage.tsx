import React from 'react';
import { Link } from 'react-router-dom';
import { getCurrentUser } from '../../lib/auth';
import { getOrgById, getRoomsByOrg, updateRoom, createRoom } from '../../lib/db';
import { canManageOrg } from '../../lib/permissions';
import { getCurrentMembership } from '../../lib/org';
import { Card, Badge, Button, Input, Select, Textarea, Modal } from '../../components/ui';
import { ROOM_TYPE_LABELS, RENT_TYPE_LABELS, VISIBILITY_LABELS } from '../../types';
import type { Room, RoomType, RentType, RoomVisibility } from '../../types';
import { cn, formatPrice, generateSlug } from '../../lib/utils';
import { Plus, Edit, Power, Eye, ExternalLink, Trash2, ImagePlus } from 'lucide-react';

const MAX_ROOM_PHOTOS = 8;

export default function OrgRoomsPage() {
  const user = getCurrentUser();
  const navigate = React.useMemo(() => null, []);
  const [showForm, setShowForm] = React.useState(false);
  const [editRoom, setEditRoom] = React.useState<Room | null>(null);
  const [error, setError] = React.useState('');
  const [, setRefresh] = React.useState(0);

  if (!user) return null;
  const member = getCurrentMembership(user.id);
  const org = member ? getOrgById(member.organizationId) : undefined;
  if (!org) return null;
  const { canManage } = canManageOrg(user, org.id);
  const rooms = getRoomsByOrg(org.id);

  const changeStatus = (roomId: string, status: 'ACTIVE' | 'INACTIVE') => {
    setError('');
    void updateRoom(roomId, { status }).then(() => setRefresh(r => r + 1)).catch((err: unknown) => {
      setError(err instanceof Error ? err.message : 'Не удалось обновить помещение');
    });
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-bold text-[#0f1729]">Помещения <span className="text-[#94a3b8] font-normal">({rooms.length})</span></h2>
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
                <div className="flex items-center gap-2 mb-2 flex-wrap">
                  <Link to={`/rooms/${room.slug}`} className="font-bold text-[#0f1729] hover:text-[#d4a853] transition-colors">{room.name}</Link>
                  <Badge variant={room.status === 'ACTIVE' ? 'green' : 'red'}>
                    {room.status === 'ACTIVE' ? 'Активно' : 'Неактивно'}
                  </Badge>
                  <Badge variant={room.visibility === 'PUBLIC' ? 'blue' : 'purple'}>
                    {VISIBILITY_LABELS[room.visibility]}
                  </Badge>
                </div>
                <div className="text-sm text-[#64748b] mb-1">
                  {ROOM_TYPE_LABELS[room.roomType]} • {room.capacity} чел. • {room.address}
                </div>
                <div className="text-sm font-bold text-[#0f1729]">
                  {formatPrice(room.pricePerHour || room.pricePerDay || room.pricePerWeek || room.pricePerMonth || 0)}
                  {room.rentType === 'HOURLY' ? '/час' : room.rentType === 'DAILY' ? '/день' : room.rentType === 'WEEKLY' ? '/нед' : '/мес'}
                </div>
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
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-[#f4f1ea] to-[#e8e4dc] flex items-center justify-center">
            <span className="text-2xl">🏢</span>
          </div>
          <p className="text-[#64748b]">Пока нет помещений</p>
        </div>
      )}

      {showForm && <RoomFormModal key={editRoom?.id || 'new'} isOpen={showForm} onClose={() => setShowForm(false)} room={editRoom} orgId={org.id} onSave={() => { setShowForm(false); setRefresh(r => r + 1); }} />}
    </div>
  );
}

function RoomFormModal({ isOpen, onClose, room, orgId, onSave }: {
  isOpen: boolean; onClose: () => void; room: Room | null; orgId: string; onSave: () => void;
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
  const [minDuration, setMinDuration] = React.useState(String(room?.minBookingDuration || '60'));
  const [photoUrls, setPhotoUrls] = React.useState<string[]>(
    room?.photos?.length ? room.photos.map((photo) => photo.url) : [''],
  );
  const [error, setError] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (room) {
      setName(room.name); setDescription(room.description); setAddress(room.address); setCity(room.city);
      setRoomType(room.roomType); setVisibility(room.visibility); setRentType(room.rentType);
      setPrice(String(room.pricePerHour || room.pricePerDay || room.pricePerWeek || room.pricePerMonth || ''));
      setCapacity(String(room.capacity)); setArea(String(room.area || '')); setMinDuration(String(room.minBookingDuration));
      setPhotoUrls(room.photos?.length ? room.photos.map((photo) => photo.url) : ['']);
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

    const cleanedPhotos = photoUrls.map((url) => url.trim()).filter(Boolean);
    for (const url of cleanedPhotos) {
      if (!/^https?:\/\//i.test(url)) {
        setError('Ссылка на фото должна начинаться с http:// или https://');
        return;
      }
    }

    const priceNum = Number(price) || 0;
    const priceData: Partial<Room> = {};
    if (rentType === 'HOURLY') priceData.pricePerHour = priceNum;
    else if (rentType === 'DAILY') priceData.pricePerDay = priceNum;
    else if (rentType === 'WEEKLY') priceData.pricePerWeek = priceNum;
    else priceData.pricePerMonth = priceNum;

    const roomData = {
      organizationId: orgId, name, slug: room?.slug || generateSlug(name), description, address, city,
      capacity: Number(capacity), area: area ? Number(area) : null, roomType, visibility, rentType,
      ...priceData, currency: 'RUB', minBookingDuration: Number(minDuration), status: 'ACTIVE' as const,
      photos: cleanedPhotos.map((url, sortOrder) => ({
        id: Math.random().toString(36),
        roomId: room?.id || '',
        url,
        sortOrder,
        createdAt: new Date().toISOString(),
      })),
    };
    setSaving(true);
    const action = room ? updateRoom(room.id, roomData) : createRoom(roomData);
    void action.then(() => onSave()).catch((err: unknown) => {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить помещение');
      setSaving(false);
    });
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
        </div>        <div className="grid grid-cols-2 gap-3">
          <Select label="Тип помещения" options={Object.entries(ROOM_TYPE_LABELS).map(([v, l]) => ({ value: v, label: l }))} value={roomType} onChange={e => setRoomType(e.target.value as RoomType)} />
          <Select label="Видимость" options={Object.entries(VISIBILITY_LABELS).map(([v, l]) => ({ value: v, label: l }))} value={visibility} onChange={e => setVisibility(e.target.value as RoomVisibility)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Select label="Тип аренды" options={Object.entries(RENT_TYPE_LABELS).map(([v, l]) => ({ value: v, label: l }))} value={rentType} onChange={e => setRentType(e.target.value as RentType)} />
          <Input label={priceLabel} type="number" value={price} onChange={e => setPrice(e.target.value)} min={0} />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Input label="Вместимость" type="number" value={capacity} onChange={e => setCapacity(e.target.value)} min={1} required />
          <Input label="Площадь (м²)" type="number" value={area} onChange={e => setArea(e.target.value)} min={0} />
          <Input label="Мин. время (мин)" type="number" value={minDuration} onChange={e => setMinDuration(e.target.value)} min={15} />
        </div>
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
                aria-label={`Удалить фото ${index + 1}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          {photoUrls.length < MAX_ROOM_PHOTOS && (
            <button
              type="button"
              onClick={addPhotoField}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1e3a5f] hover:text-[#d4a853] transition-colors"
            >
              <ImagePlus className="w-4 h-4" /> Добавить ещё фото
            </button>
          )}
          {photoUrls.some((url) => url.trim()) && (
            <div className="grid grid-cols-4 gap-2 pt-1">
              {photoUrls.filter((url) => url.trim()).map((url, index) => (
                <div key={`${url}-${index}`} className="aspect-[4/3] rounded-lg overflow-hidden border border-[#e8e4dc] bg-[#f4f1ea]">
                  <img src={url} alt={`Превью ${index + 1}`} className="w-full h-full object-cover" />
                </div>
              ))}
            </div>
          )}
        </div>
        {error && <div className="text-sm text-rose-600 bg-rose-50 border border-rose-100 p-2.5 rounded-lg">{error}</div>}
        <div className="flex gap-3 justify-end pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Отмена</Button>
          <Button type="submit" variant="gold" disabled={saving}>{saving ? 'Сохранение...' : room ? 'Сохранить' : 'Создать'}</Button>
        </div>
      </form>
    </Modal>
  );
}
