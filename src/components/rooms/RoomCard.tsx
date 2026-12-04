import React from 'react';
import { Link } from 'react-router-dom';
import type { Room } from '../../types';
import { ROOM_TYPE_LABELS } from '../../types';
import { roomRating } from '../../lib/reviews';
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
  const rating = roomRating(room.id);
  const photoCount = room.photos?.length || 0;

  return (
    <div className={cn(
      'group relative bg-[var(--surface)] rounded-2xl overflow-hidden border border-[var(--border-soft)] transition-all duration-500 ease-out',
      'hover:shadow-xl hover:shadow-[#1e3932]/08 hover:-translate-y-1 hover:border-[#d6c093]/50',
      room.status === 'INACTIVE' && 'opacity-50 grayscale'
    )}>
      <div className="relative">
        <RoomPhotoGallery
          variant="card"
          photos={room.photos}
          alt={room.name}
          linkTo={`/rooms/${room.slug}`}
        />

        <div className="pointer-events-none absolute inset-0 z-[1] bg-[#1e3932]/30 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

        <div className="pointer-events-none absolute top-3 left-3 z-[3] flex gap-1.5">
          {room.status === 'INACTIVE' && (
            <span className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-[#8b4a4a]/90 text-[#f7f5ef] backdrop-blur-sm">
              Неактивно
            </span>
          )}
          {room.visibility === 'EMPLOYEES_ONLY' && (
            <span className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-[#1e3932]/85 text-[#e2d0aa] backdrop-blur-sm">
              Для сотрудников
            </span>
          )}
        </div>

        <div className="pointer-events-none absolute top-3 right-3 z-[3] flex flex-col items-end gap-1.5">
          <span className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-[var(--surface)]/95 backdrop-blur-sm text-[var(--page-fg)] shadow-sm border border-[var(--border-soft)]/60">
            {ROOM_TYPE_LABELS[room.roomType]}
          </span>
          {photoCount > 1 && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#1e3932]/65 text-[#f2f4f2] backdrop-blur-sm">
              {photoCount} фото
            </span>
          )}
        </div>

        <div className="pointer-events-none absolute bottom-3 right-3 z-[3] opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all duration-500">
          <div className="px-3 py-1.5 rounded-lg bg-[var(--surface)]/95 backdrop-blur-sm shadow-lg border border-[var(--border-soft)]/50">
            <span className="text-xs font-bold text-[var(--page-fg)]">
              Подробнее <ArrowUpRight className="w-3 h-3 inline ml-0.5" />
            </span>
          </div>
        </div>
      </div>

      <Link to={`/rooms/${room.slug}`} className="block p-5">
        <div className="flex items-start justify-between gap-2 mb-3">
          <h3 className="font-bold text-[var(--page-fg)] text-base group-hover:text-[var(--link)] transition-colors line-clamp-1">
            {room.name}
          </h3>
        </div>

        <div className="flex items-center gap-1.5 text-[var(--text-muted)] text-sm mb-4">
          <MapPin className="w-3.5 h-3.5 text-[var(--link)] flex-shrink-0 opacity-80" />
          <span className="truncate">{room.address}</span>
        </div>

        <div className="flex items-center gap-4 mb-4 pb-4 border-b border-[var(--border-soft)]">
          <div className="flex items-center gap-1.5 text-[var(--text-soft)]">
            <Users className="w-3.5 h-3.5 text-[var(--text-muted)] opacity-70" />
            <span className="text-xs font-medium">{room.capacity} чел.</span>
          </div>
          {room.area && (
            <div className="flex items-center gap-1.5 text-[var(--text-soft)]">
              <Maximize className="w-3.5 h-3.5 text-[var(--text-muted)] opacity-70" />
              <span className="text-xs font-medium">{room.area} м²</span>
            </div>
          )}
          {rating.count > 0 && (
            <div className="flex items-center gap-1 text-[var(--text-soft)] ml-auto">
              <Star className="w-3.5 h-3.5 text-[#c9b07c] fill-[#c9b07c]" />
              <span className="text-xs font-bold text-[var(--page-fg)]">{rating.average.toFixed(1)}</span>
              <span className="text-[10px] text-[var(--text-muted)]">({rating.count})</span>
            </div>
          )}
        </div>

        <div className="flex items-end justify-between">
          <div>
            {price === 0 ? (
              <span className="text-sm font-semibold text-[#4a7c6a]">Бесплатно</span>
            ) : (
              <>
                <span className="text-xl font-bold text-[var(--link)]">{price.toLocaleString('ru-RU')}</span>
                <span className="text-sm text-[var(--text-muted)] ml-0.5"> ₽</span>
                <span className="text-xs text-[var(--text-muted)] ml-1 opacity-80">{priceUnit}</span>
              </>
            )}
          </div>
          <div className="w-8 h-8 rounded-full bg-[var(--surface-muted)] flex items-center justify-center group-hover:bg-[var(--accent-solid)] transition-colors duration-300">
            <ArrowUpRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--btn-fg)] transition-colors duration-300" />
          </div>
        </div>
      </Link>
    </div>
  );
}
