import React from 'react';
import { getRooms, getMembersByUser } from '../lib/db';
import { getCurrentUser } from '../lib/auth';
import { canViewRoom } from '../lib/permissions';
import { RoomCard } from '../components/rooms/RoomCard';
import { Select } from '../components/ui';
import { ROOM_TYPE_LABELS } from '../types';
import type { Room } from '../types';
import { Search, SlidersHorizontal, ArrowRight, Sparkles } from 'lucide-react';

export default function HomePage() {
  const [search, setSearch] = React.useState('');
  const [roomType, setRoomType] = React.useState('');
  const [city, setCity] = React.useState('');
  const [minCapacity, setMinCapacity] = React.useState('');
  const [visibility, setVisibility] = React.useState('');
  const [showFilters, setShowFilters] = React.useState(false);

  const user = getCurrentUser();
  const isOrgMember = user ? getMembersByUser(user.id).length > 0 : false;
  const allRooms = getRooms();

  const filteredRooms = allRooms.filter((room: Room) => {
    if (room.status !== 'ACTIVE') return false;
    if (room.visibility === 'UNLISTED' || !canViewRoom(user, room)) return false;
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
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0f1729] via-[#1e3a5f] to-[#0f1729]">
        <div className="absolute inset-0 noise-bg" />
        <div className="absolute top-20 right-20 w-72 h-72 bg-[#d4a853]/10 rounded-full blur-3xl float-slow" />
        <div className="absolute bottom-10 left-10 w-96 h-96 bg-[#4a90d9]/10 rounded-full blur-3xl float-medium" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-[#d4a853]/5 rounded-full blur-3xl" />
        
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 md:py-28">
          <div className="max-w-3xl animate-fade-in-up">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 backdrop-blur-sm mb-6">
              <Sparkles className="w-3.5 h-3.5 text-[#d4a853]" />
              <span className="text-xs font-medium text-white/80 tracking-wide">Помещения для вашего бизнеса</span>
            </div>
            <h1 className="text-4xl md:text-6xl font-bold text-white leading-[1.1] mb-6">
              Найдите идеальное
              <br />
              <span className="text-gradient-gold">пространство</span>
            </h1>
            <p className="text-lg md:text-xl text-white/60 max-w-xl leading-relaxed mb-8">
              Переговорные, офисы, конференц-залы — всё для продуктивной работы вашей команды. Бронируйте за минуты.
            </p>
            <div className="flex flex-wrap gap-6 text-sm">
              <div className="flex items-center gap-2 text-white/70">
                <div className="w-1.5 h-1.5 rounded-full bg-[#d4a853]" />
                <span>Гибкие сроки аренды</span>
              </div>
              <div className="flex items-center gap-2 text-white/70">
                <div className="w-1.5 h-1.5 rounded-full bg-[#d4a853]" />
                <span>Мгновенное подтверждение</span>
              </div>
              <div className="flex items-center gap-2 text-white/70">
                <div className="w-1.5 h-1.5 rounded-full bg-[#d4a853]" />
                <span>Проверенные помещения</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom wave */}
        <div className="absolute bottom-0 left-0 right-0">
          <svg viewBox="0 0 1440 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full">
            <path d="M0 60L1440 60L1440 30C1440 30 1200 0 720 0C240 0 0 30 0 30L0 60Z" fill="#faf8f3" />
          </svg>
        </div>
      </section>

      {/* Search section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 relative z-10 mb-12">
        <div className="bg-white rounded-2xl shadow-xl shadow-[#0f1729]/5 border border-[#e8e4dc] p-5 animate-fade-in-up stagger-2">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 relative group">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8] group-focus-within:text-[#d4a853] transition-colors" />
              <input
                type="text"
                placeholder="Поиск по названию или адресу..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-11 pr-4 py-3 bg-[#faf8f3] border border-[#e8e4dc] rounded-xl text-sm placeholder:text-[#94a3b8] focus:outline-none focus:border-[#d4a853] focus:bg-white focus:ring-2 focus:ring-[#d4a853]/10 transition-all"
              />
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-medium transition-all ${showFilters ? 'bg-[#0f1729] text-white' : 'bg-[#f4f1ea] text-[#475569] hover:bg-[#e8e4dc]'}`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              Фильтры
            </button>
          </div>

          {showFilters && (
            <div className={`grid grid-cols-1 ${isOrgMember ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-3 mt-4 pt-4 border-t border-[#f4f1ea] animate-fade-in`}>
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
                className="px-4 py-2.5 bg-[#faf8f3] border border-[#e8e4dc] rounded-lg text-sm focus:outline-none focus:border-[#d4a853] focus:ring-2 focus:ring-[#d4a853]/10 transition-all"
              />
              <input
                type="number"
                placeholder="Вместимость от"
                value={minCapacity}
                onChange={e => setMinCapacity(e.target.value)}
                min={1}
                className="px-4 py-2.5 bg-[#faf8f3] border border-[#e8e4dc] rounded-lg text-sm focus:outline-none focus:border-[#d4a853] focus:ring-2 focus:ring-[#d4a853]/10 transition-all"
              />
            </div>
          )}
        </div>
      </section>

      {/* Results */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="flex items-end justify-between mb-8">
          <div>
            <div className="accent-line mb-3" />
            <h2 className="text-2xl md:text-3xl font-bold text-[#0f1729]">Доступные помещения</h2>
            <p className="text-sm text-[#64748b] mt-1">Найдено: {filteredRooms.length}</p>
          </div>
        </div>

        {filteredRooms.length === 0 ? (
          <div className="text-center py-20 animate-fade-in">
            <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-[#f4f1ea] to-[#e8e4dc] flex items-center justify-center">
              <span className="text-3xl">🏢</span>
            </div>
            <h3 className="text-lg font-semibold text-[#0f1729] mb-2">Помещения не найдены</h3>
            <p className="text-[#64748b]">Попробуйте изменить параметры поиска</p>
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
