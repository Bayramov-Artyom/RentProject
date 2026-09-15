import React from 'react';
import { getRooms } from '../lib/db';
import { RoomCard } from '../components/rooms/RoomCard';
import { Input, Select } from '../components/ui';
import { ROOM_TYPE_LABELS } from '../types';
import type { Room } from '../types';
import { Search, SlidersHorizontal } from 'lucide-react';

export default function HomePage() {
  const [search, setSearch] = React.useState('');
  const [roomType, setRoomType] = React.useState('');
  const [city, setCity] = React.useState('');
  const [minCapacity, setMinCapacity] = React.useState('');
  const [showFilters, setShowFilters] = React.useState(false);

  const allRooms = getRooms();
  
  const filteredRooms = allRooms.filter((room: Room) => {
    if (room.status !== 'ACTIVE') return false;
    if (room.visibility !== 'PUBLIC') return false;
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Hero */}
      <div className="text-center mb-10">
        <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-3">
          Аренда помещений для вашего бизнеса
        </h1>
        <p className="text-lg text-gray-600 max-w-2xl mx-auto">
          Найдите идеальное помещение для встреч, работы и мероприятий. 
          Переговорные, офисы, конференц-залы — всё в одном месте.
        </p>
      </div>

      {/* Search */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Поиск по названию или адресу..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="flex items-center gap-2 px-4 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Фильтры
          </button>
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 pt-4 border-t">
            <Select
              options={roomTypeOptions}
              value={roomType}
              onChange={e => setRoomType(e.target.value)}
            />
            <Input
              placeholder="Город"
              value={city}
              onChange={e => setCity(e.target.value)}
            />
            <Input
              type="number"
              placeholder="Вместимость от"
              value={minCapacity}
              onChange={e => setMinCapacity(e.target.value)}
              min={1}
            />
          </div>
        )}
      </div>

      {/* Results */}
      <div className="mb-4 text-sm text-gray-500">
        Найдено помещений: {filteredRooms.length}
      </div>

      {filteredRooms.length === 0 ? (
        <div className="text-center py-16">
          <div className="text-5xl mb-4">🏢</div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">Помещения не найдены</h3>
          <p className="text-gray-500">Попробуйте изменить параметры поиска</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredRooms.map(room => (
            <RoomCard key={room.id} room={room} />
          ))}
        </div>
      )}
    </div>
  );
}
