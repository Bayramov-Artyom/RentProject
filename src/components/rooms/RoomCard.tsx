import React from 'react';
import { Link } from 'react-router-dom';
import type { Room } from '../../types';
import { ROOM_TYPE_LABELS } from '../../types';
import { getRoomRating } from '../../lib/reviews';
import { cn } from '../../lib/utils';
import { RoomPhotoGallery } from './RoomPhotoGallery';
import { MapPin, Users, Maximize, ArrowUpRight, Star } from 'lucide-react';

interface RoomCardProps {
  room: Room;
}

export function RoomCard({ room }: RoomCardProps) {
  const price = room.rentType === 'HOURLY' ? room.pricePerHour || 0
    : room.rentType === 'DAILY' ? room.pricePerDay || 0
    : room.rentType === 'WEEKLY' ? room.pricePerWeek || 0
    : room.pricePerMonth || 0;

  const priceUnit = room.rentType === 'HOURLY' ? '/час' : room.rentType === 'DAILY' ? '/день' : room.rentType === 'WEEKLY' ? '/нед' : '/мес';
  const rating = getRoomRating(room.id);
  const photoCount = room.photos?.length || 0;

  return (
    <div className={cn(
      'group relative bg-white rounded-2xl overflow-hidden border border-[#e8e4dc] transition-all duration-500 ease-out',
      'hover:shadow-2xl hover:shadow-[#0f1729]/10 hover:-translate-y-1 hover:border-[#d4a853]/30',
      room.status === 'INACTIVE' && 'opacity-50 grayscale'
    )}>
      <div className="relative">
        <RoomPhotoGallery
          variant="card"
          photos={room.photos}
          alt={room.name}
          linkTo={`/rooms/${room.slug}`}
        />

        <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-t from-[#0f1729]/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

        <div className="pointer-events-none absolute top-3 left-3 z-[3] flex gap-1.5">
          {room.status === 'INACTIVE' && (
            <span className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-red-500/90 text-white backdrop-blur-sm">
              Неактивно
            </span>
          )}
          {room.visibility === 'EMPLOYEES_ONLY' && (
            <span className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-violet-500/90 text-white backdrop-blur-sm">
              Для сотрудников
            </span>
          )}
        </div>

        <div className="pointer-events-none absolute top-3 right-3 z-[3] flex flex-col items-end gap-1.5">
          <span className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-white/95 backdrop-blur-sm text-[#0f1729] shadow-sm">
            {ROOM_TYPE_LABELS[room.roomType]}
          </span>
          {photoCount > 1 && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#0f1729]/70 text-white backdrop-blur-sm">
              {photoCount} фото
            </span>
          )}
        </div>

        <div className="pointer-events-none absolute bottom-3 right-3 z-[3] opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all duration-500">
          <div className="px-3 py-1.5 rounded-lg bg-white/95 backdrop-blur-sm shadow-lg">
            <span className="text-xs font-bold text-[#0f1729]">
              Подробнее <ArrowUpRight className="w-3 h-3 inline ml-0.5" />
            </span>
          </div>
        </div>
      </div>

      <Link to={`/rooms/${room.slug}`} className="block p-5">
        <div className="flex items-start justify-between gap-2 mb-3">
          <h3 className="font-bold text-[#0f1729] text-base group-hover:text-[#1e3a5f] transition-colors line-clamp-1">
            {room.name}
          </h3>
        </div>

        <div className="flex items-center gap-1.5 text-[#64748b] text-sm mb-4">
          <MapPin className="w-3.5 h-3.5 text-[#d4a853] flex-shrink-0" />
          <span className="truncate">{room.address}</span>
        </div>

        <div className="flex items-center gap-4 mb-4 pb-4 border-b border-[#f4f1ea]">
          <div className="flex items-center gap-1.5 text-[#475569]">
            <Users className="w-3.5 h-3.5 text-[#94a3b8]" />
            <span className="text-xs font-medium">{room.capacity} чел.</span>
          </div>
          {room.area && (
            <div className="flex items-center gap-1.5 text-[#475569]">
              <Maximize className="w-3.5 h-3.5 text-[#94a3b8]" />
              <span className="text-xs font-medium">{room.area} м²</span>
            </div>
          )}
          {rating.count > 0 && (
            <div className="flex items-center gap-1 text-[#475569] ml-auto">
              <Star className="w-3.5 h-3.5 text-[#d4a853] fill-[#d4a853]" />
              <span className="text-xs font-bold text-[#0f1729]">{rating.average.toFixed(1)}</span>
              <span className="text-[10px] text-[#94a3b8]">({rating.count})</span>
            </div>
          )}
        </div>

        <div className="flex items-end justify-between">
          <div>
            {price === 0 ? (
              <span className="text-sm font-semibold text-emerald-700">Бесплатно</span>
            ) : (
              <>
                <span className="text-xl font-bold text-[#0f1729]">{price.toLocaleString('ru-RU')}</span>
                <span className="text-sm text-[#64748b] ml-0.5"> ₽</span>
                <span className="text-xs text-[#94a3b8] ml-1">{priceUnit}</span>
              </>
            )}
          </div>
          <div className="w-8 h-8 rounded-full bg-[#f4f1ea] flex items-center justify-center group-hover:bg-[#d4a853] transition-colors duration-300">
            <ArrowUpRight className="w-4 h-4 text-[#64748b] group-hover:text-[#0f1729] transition-colors duration-300" />
          </div>
        </div>
      </Link>
    </div>
  );
}
