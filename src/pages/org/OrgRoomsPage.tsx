import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getCurrentUser } from '../../lib/auth';
import { getMembersByUser, getOrgById, getRoomsByOrg, updateRoom, createRoom } from '../../lib/db';
import { canManageOrg } from '../../lib/permissions';
import { Card, Badge, Button, Input, Select, Textarea, Modal } from '../../components/ui';
import { ROOM_TYPE_LABELS, RENT_TYPE_LABELS, VISIBILITY_LABELS } from '../../types';
import type { Room, RoomType, RentType, RoomVisibility } from '../../types';
import { formatPrice, generateSlug } from '../../lib/utils';
import { Plus, Edit, Power, Eye } from 'lucide-react';

export default function OrgRoomsPage() {
  const user = getCurrentUser();
  const navigate = useNavigate();
  const [showForm, setShowForm] = React.useState(false);
  const [editRoom, setEditRoom] = React.useState<Room | null>(null);
  const [, setRefresh] = React.useState(0);

  if (!user) return null;
  const members = getMembersByUser(user.id);
  const org = getOrgById(members[0].organizationId);
  if (!org) return null;
  const { canManage } = canManageOrg(user, org.id);

  const rooms = getRoomsByOrg(org.id);

  const handleDeactivate = (roomId: string) => {
    updateRoom(roomId, { status: 'INACTIVE' });
    setRefresh(r => r + 1);
  };

  const handleActivate = (roomId: string) => {
    updateRoom(roomId, { status: 'ACTIVE' });
    setRefresh(r => r + 1);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-gray-900">Помещения ({rooms.length})</h2>
        {canManage && (
          <Button onClick={() => { setEditRoom(null); setShowForm(true); }}>
            <Plus className="w-4 h-4 mr-1" /> Добавить
          </Button>
        )}
      </div>

      <div className="space-y-3">
        {rooms.map(room => (
          <Card key={room.id} className="p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-semibold text-gray-900">{room.name}</h3>
                  <Badge variant={room.status === 'ACTIVE' ? 'green' : 'red'}>
                    {room.status === 'ACTIVE' ? 'Активно' : 'Неактивно'}
                  </Badge>
                  <Badge variant={room.visibility === 'PUBLIC' ? 'blue' : 'purple'}>
                    {VISIBILITY_LABELS[room.visibility]}
                  </Badge>
                </div>
                <div className="text-sm text-gray-500">
                  {ROOM_TYPE_LABELS[room.roomType]} • {room.capacity} чел. • {room.address}
                </div>
                <div className="text-sm font-medium text-indigo-600 mt-1">
                  {formatPrice(room.pricePerHour || room.pricePerDay || room.pricePerWeek || room.pricePerMonth || 0)}
                  {room.rentType === 'HOURLY' ? '/час' : room.rentType === 'DAILY' ? '/день' : room.rentType === 'WEEKLY' ? '/нед' : '/мес'}
                </div>
              </div>
              {canManage && (
                <div className="flex items-center gap-2">
                  <button onClick={() => { setEditRoom(room); setShowForm(true); }} className="text-gray-500 hover:text-indigo-600" title="Редактировать">
                    <Edit className="w-4 h-4" />
                  </button>
                  {room.status === 'ACTIVE' ? (
                    <button onClick={() => handleDeactivate(room.id)} className="text-gray-500 hover:text-red-600" title="Деактивировать">
                      <Power className="w-4 h-4" />
                    </button>
                  ) : (
                    <button onClick={() => handleActivate(room.id)} className="text-gray-500 hover:text-green-600" title="Активировать">
                      <Eye className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </Card>
        ))}
      </div>

      {rooms.length === 0 && (
        <div className="text-center py-12">
          <div className="text-4xl mb-3">🏢</div>
          <p className="text-gray-500">Пока нет помещений</p>
        </div>
      )}

      <RoomFormModal
        isOpen={showForm}
        onClose={() => setShowForm(false)}
        room={editRoom}
        orgId={org.id}
        onSave={() => { setShowForm(false); setRefresh(r => r + 1); }}
      />
    </div>
  );
}

function RoomFormModal({ isOpen, onClose, room, orgId, onSave }: {
  isOpen: boolean;
  onClose: () => void;
  room: Room | null;
  orgId: string;
  onSave: () => void;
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
  const [photoUrl, setPhotoUrl] = React.useState(room?.photos?.[0]?.url || '');
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    if (room) {
      setName(room.name);
      setDescription(room.description);
      setAddress(room.address);
      setCity(room.city);
      setRoomType(room.roomType);
      setVisibility(room.visibility);
      setRentType(room.rentType);
      setPrice(String(room.pricePerHour || room.pricePerDay || room.pricePerWeek || room.pricePerMonth || ''));
      setCapacity(String(room.capacity));
      setArea(String(room.area || ''));
      setMinDuration(String(room.minBookingDuration));
      setPhotoUrl(room.photos?.[0]?.url || '');
    }
  }, [room]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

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
      organizationId: orgId,
      name,
      slug: room?.slug || generateSlug(name),
      description,
      address,
      city,
      capacity: Number(capacity),
      area: area ? Number(area) : undefined,
      roomType,
      visibility,
      rentType,
      ...priceData,
      currency: 'RUB',
      minBookingDuration: Number(minDuration),
      status: 'ACTIVE' as const,
      photos: photoUrl ? [{ id: Math.random().toString(36), roomId: '', url: photoUrl, sortOrder: 0, createdAt: new Date().toISOString() }] : [],
    };

    if (room) {
      updateRoom(room.id, roomData);
    } else {
      createRoom(roomData as any);
    }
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
        </div>
        <div className="grid grid-cols-2 gap-3">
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
        {error && <div className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</div>}
        <div className="flex gap-3 justify-end">
          <Button type="button" variant="secondary" onClick={onClose}>Отмена</Button>
          <Button type="submit">{room ? 'Сохранить' : 'Создать'}</Button>
        </div>
      </form>
    </Modal>
  );
}
