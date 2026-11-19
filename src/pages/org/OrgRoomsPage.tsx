import React from 'react';
import { Link } from 'react-router-dom';
import { getCurrentUser } from '../../lib/auth';
import { getOrgById, getRoomsByOrg, updateRoom, createRoom } from '../../lib/db';
import { canManageOrg } from '../../lib/permissions';
import { getCurrentMembership } from '../../lib/org';
import { Card, Badge, Button, Input, Select, Textarea, Modal } from '../../components/ui';
import { ROOM_TYPE_LABELS, RENT_TYPE_LABELS, VISIBILITY_LABELS } from '../../types';
import type { Room, RoomType, RentType, RoomVisibility } from '../../types';
import { formatPrice, generateSlug } from '../../lib/utils';
import { Plus, Edit, Power, Eye, ExternalLink } from 'lucide-react';

export default function OrgRoomsPage() {
  const user = getCurrentUser();
  const navigate = React.useMemo(() => null, []);
  const [showForm, setShowForm] = React.useState(false);
  const [editRoom, setEditRoom] = React.useState<Room | null>(null);
  const [, setRefresh] = React.useState(0);

  if (!user) return null;
  const member = getCurrentMembership(user.id);
  const org = member ? getOrgById(member.organizationId) : undefined;
  if (!org) return null;
  const { canManage } = canManageOrg(user, org.id);
  const rooms = getRoomsByOrg(org.id);

  const handleDeactivate = (roomId: string) => { updateRoom(roomId, { status: 'INACTIVE' }); setRefresh(r => r + 1); };
  const handleActivate = (roomId: string) => { updateRoom(roomId, { status: 'ACTIVE' }); setRefresh(r => r + 1); };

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
                    <button onClick={() => handleDeactivate(room.id)} className="w-9 h-9 flex items-center justify-center rounded-lg text-[#64748b] hover:text-rose-600 hover:bg-rose-50 transition-all" title="Деактивировать">
                      <Power className="w-4 h-4" />
                    </button>
                  ) : (
                    <button onClick={() => handleActivate(room.id)} className="w-9 h-9 flex items-center justify-center rounded-lg text-[#64748b] hover:text-emerald-600 hover:bg-emerald-50 transition-all" title="Активировать">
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
  const [photoUrl, setPhotoUrl] = React.useState(room?.photos?.[0]?.url || '');  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (room) {
      setName(room.name); setDescription(room.description); setAddress(room.address); setCity(room.city);
      setRoomType(room.roomType); setVisibility(room.visibility); setRentType(room.rentType);
      setPrice(String(room.pricePerHour || room.pricePerDay || room.pricePerWeek || room.pricePerMonth || ''));
      setCapacity(String(room.capacity)); setArea(String(room.area || '')); setMinDuration(String(room.minBookingDuration));
      setPhotoUrl(room.photos?.[0]?.url || '');
    }
  }, [room]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault(); setError('');
    if (!name || name.length < 3) { setError('Название должно содержать минимум 3 символа'); return; }
    if (!address) { setError('Укажите адрес'); return; }
    if (!capacity || Number(capacity) < 1) { setError('Укажите вместимость'); return; }

    const priceNum = Number(price) || 0;
    const priceData: Partial<Room> = {};
    if (rentType === 'HOURLY') priceData.pricePerHour = priceNum;
    else if (rentType === 'DAILY') priceData.pricePerDay = priceNum;
    else if (rentType === 'WEEKLY') priceData.pricePerWeek = priceNum;
    else priceData.pricePerMonth = priceNum;

    const roomData = {
      organizationId: orgId, name, slug: room?.slug || generateSlug(name), description, address, city,      capacity: Number(capacity), area: area ? Number(area) : undefined, roomType, visibility, rentType,
      ...priceData, currency: 'RUB', minBookingDuration: Number(minDuration), status: 'ACTIVE' as const,
      photos: photoUrl ? [{ id: Math.random().toString(36), roomId: '', url: photoUrl, sortOrder: 0, createdAt: new Date().toISOString() }] : [],
    };
    if (room) updateRoom(room.id, roomData);
    else createRoom(roomData as any);
    onSave();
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
        <Input label="URL фото" value={photoUrl} onChange={e => setPhotoUrl(e.target.value)} placeholder="https://..." />
        {error && <div className="text-sm text-rose-600 bg-rose-50 border border-rose-100 p-2.5 rounded-lg">{error}</div>}
        <div className="flex gap-3 justify-end pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Отмена</Button>
          <Button type="submit" variant="gold">{room ? 'Сохранить' : 'Создать'}</Button>
        </div>
      </form>
    </Modal>
  );
}
