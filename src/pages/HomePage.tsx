import React from 'react';
import { getRooms, userMemberships } from '../lib/db';
import { currentUser } from '../lib/auth';
import { canSeeRoom } from '../lib/permissions';
import { RoomCard } from '../components/rooms/RoomCard';
import { Select } from '../components/ui';
import { ROOM_TYPE_LABELS } from '../types';
import type { Room } from '../types';
import { Search, SlidersHorizontal, ArrowRight } from 'lucide-react';

export default function HomePage() {
  const [search, setSearch] = React.useState('');
  const [roomType, setRoomType] = React.useState('');
  const [city, setCity] = React.useState('');
  const [minCapacity, setMinCapacity] = React.useState('');
  const [visibility, setVisibility] = React.useState('');
  const [showFilters, setShowFilters] = React.useState(false);

  const user = currentUser();
  const isOrgMember = user ? userMemberships(user.id).length > 0 : false;
  const allRooms = getRooms();

  const filteredRooms = allRooms.filter((room: Room) => {
    // Каталог: все публичные одобренные + внутренние, которые пользователь может видеть.
    if (room.visibility === 'PUBLIC') {
      if (room.publicationStatus !== 'APPROVED') return false;
    } else if (room.visibility === 'EMPLOYEES_ONLY') {
      if (!canSeeRoom(user, room)) return false;
    } else {
      return false; // UNLISTED в общий каталог не попадает
    }
    if (room.status !== 'ACTIVE') return false;
    if (visibility && room.visibility !== visibility) return false;
    if (search && !room.name.toLowerCase().includes(search.toLowerCase()) && !room.address.toLowerCase().includes(search.toLowerCase())) return false;
    if (roomType && room.roomType !== roomType) return false;
    if (city && !room.city.toLowerCase().includes(city.toLowerCase())) return false;
    if (minCapacity && room.capacity < Number(minCapacity)) return false;
    return true;
  });

  const roomTypeOptions = [
    { value: '', label: 'Все типы' },
    ...Object.entries(ROOM_TYPE_LABELS).map(([value, label]) => ({ value, label })),
  ];

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-x-hidden bg-[var(--hero-bg)]">
        <div className="absolute inset-0 noise-bg" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 md:pt-28 pb-24 md:pb-28">
          <div className="max-w-3xl animate-fade-in-up">
            <h1 className="text-4xl md:text-6xl font-bold text-[var(--banner-fg)] leading-[1.1] mb-6">
              Найдите идеальное
              <br />
              <span className="text-[var(--accent-solid)]">пространство</span>
            </h1>
            <p className="text-lg md:text-xl text-[var(--banner-fg)]/70 max-w-xl leading-relaxed mb-8">
              Переговорные, офисы, конференц-залы — всё для продуктивной работы вашей команды. Бронируйте за минуты.
            </p>
            <div className="flex flex-wrap gap-6 text-sm">
              <div className="flex items-center gap-2 text-[var(--banner-fg)]/75">
                <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent-solid)]" />
                <span>Гибкие сроки аренды</span>
              </div>
              <div className="flex items-center gap-2 text-[var(--banner-fg)]/75">
                <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent-solid)]" />
                <span>Мгновенное подтверждение</span>
              </div>
              <div className="flex items-center gap-2 text-[var(--banner-fg)]/75">
                <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent-solid)]" />
                <span>Проверенные помещения</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Search — ровный стык с баннером */}
      <section className="relative z-10 -mt-10 mb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[var(--surface)] rounded-2xl shadow-xl shadow-black/10 border border-[var(--border-soft)] p-5 animate-fade-in-up stagger-2">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 relative group">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)] group-focus-within:text-[var(--link)] transition-colors" />
              <input
                type="text"
                placeholder="Поиск по названию или адресу..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-11 pr-4 py-3 bg-[var(--search-bg)] border border-[var(--border-soft)] rounded-xl text-sm placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-solid)] focus:bg-[var(--surface)] transition-all"
              />
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-medium transition-colors bg-[var(--btn-bg)] text-[var(--btn-fg)] border border-[var(--btn-border)] hover:bg-[var(--btn-hover)]"
            >
              <SlidersHorizontal className="w-4 h-4" />
              Фильтры
            </button>
          </div>

          {showFilters && (
            <div className={`grid grid-cols-1 ${isOrgMember ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-3 mt-4 pt-4 border-t border-[var(--border-soft)] animate-fade-in`}>
              {isOrgMember && (
                <Select
                  options={[
                    { value: '', label: 'Все помещения' },
                    { value: 'PUBLIC', label: 'Публичные' },
                    { value: 'EMPLOYEES_ONLY', label: 'Внутренние моей организации' },
                  ]}
                  value={visibility}
                  onChange={e => setVisibility(e.target.value)}
                />
              )}
              <Select options={roomTypeOptions} value={roomType} onChange={e => setRoomType(e.target.value)} />
              <input
                type="text"
                placeholder="Город"
                value={city}
                onChange={e => setCity(e.target.value)}
                className="px-4 py-2.5 bg-[var(--search-bg)] border border-[var(--border-soft)] rounded-lg text-sm focus:outline-none focus:border-[var(--accent-solid)] transition-all"
              />
              <input
                type="number"
                placeholder="Вместимость от"
                value={minCapacity}
                onChange={e => setMinCapacity(e.target.value)}
                min={1}
                className="px-4 py-2.5 bg-[var(--search-bg)] border border-[var(--border-soft)] rounded-lg text-sm focus:outline-none focus:border-[var(--accent-solid)] transition-all"
              />
            </div>
          )}
        </div>
        </div>
      </section>

      {/* Results */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="flex items-end justify-between mb-8">
          <div>
            <div className="accent-line mb-3" />
            <h2 className="text-2xl md:text-3xl font-bold text-[var(--page-fg)]">Доступные помещения</h2>
            <p className="text-sm text-[var(--text-muted)] mt-1">Найдено: {filteredRooms.length}</p>
          </div>
        </div>

        {filteredRooms.length === 0 ? (
          <div className="text-center py-20 animate-fade-in">
            <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-[var(--surface-muted)] flex items-center justify-center">
              <span className="text-3xl">🏢</span>
            </div>
            <h3 className="text-lg font-semibold text-[var(--page-fg)] mb-2">Помещения не найдены</h3>
            <p className="text-[var(--text-muted)]">Попробуйте изменить параметры поиска</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredRooms.map((room, i) => (
              <div key={room.id} className={`animate-fade-in-up stagger-${Math.min(i + 1, 6)}`}>
                <RoomCard room={room} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
