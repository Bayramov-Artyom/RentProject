import React from 'react';
import { Link } from 'react-router-dom';
import type { Room } from '../../types';
import { ROOM_TYPE_LABELS } from '../../types';
import { cn } from '../../lib/utils';
import { MapPin, Users, Maximize } from 'lucide-react';

interface RoomCardProps {
  room: Room;
}

export function RoomCard({ room }: RoomCardProps) {
  const photo = room.photos?.[0]?.url || 'https://placehold.co/800x600/gray/white?text=Нет+фото';
  const price = room.rentType === 'HOURLY' ? room.pricePerHour || 0
    : room.rentType === 'DAILY' ? room.pricePerDay || 0
    : room.rentType === 'WEEKLY' ? room.pricePerWeek || 0
    : room.pricePerMonth || 0;

  return (
    <Link to={`/rooms/${room.slug}`} className="group">
      <div className={cn(
        'bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden transition-all hover:shadow-lg',
        room.status === 'INACTIVE' && 'opacity-60'
      )}>
        <div className="relative aspect-[4/3] overflow-hidden bg-gray-100">
          <img src={photo} alt={room.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
          {room.status === 'INACTIVE' && (
            <div className="absolute top-2 right-2 bg-red-500 text-white text-xs px-2 py-1 rounded-full">Неактивно</div>
          )}
          {room.visibility === 'EMPLOYEES_ONLY' && (
            <div className="absolute top-2 left-2 bg-purple-500 text-white text-xs px-2 py-1 rounded-full">Для сотрудников</div>
          )}
        </div>
        <div className="p-4">
          <div className="flex items-start justify-between gap-2 mb-2">
            <h3 className="font-semibold text-gray-900 group-hover:text-indigo-600 transition-colors line-clamp-1">{room.name}</h3>
            <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full whitespace-nowrap">{ROOM_TYPE_LABELS[room.roomType]}</span>
          </div>
          <div className="flex items-center gap-1 text-sm text-gray-500 mb-3">
            <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="truncate">{room.address}</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 text-sm text-gray-500">
              <div className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                <span>{room.capacity}</span>
              </div>
              {room.area && (
                <div className="flex items-center gap-1">
                  <Maximize className="w-3.5 h-3.5" />
                  <span>{room.area} м²</span>
                </div>
              )}
            </div>
            <div className="text-right">
              <span className="text-lg font-bold text-indigo-600">
                {price === 0 ? 'Бесплатно' : `${price.toLocaleString('ru-RU')} ₽${room.rentType === 'HOURLY' ? '/час' : room.rentType === 'DAILY' ? '/день' : room.rentType === 'WEEKLY' ? '/нед' : '/мес'}`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
