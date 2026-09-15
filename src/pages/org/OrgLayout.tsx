import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { getCurrentUser } from '../../lib/auth';
import { getMembersByUser, getOrgById, getRoomsByOrg, getBookingsByOrg } from '../../lib/db';
import { canManageOrg } from '../../lib/permissions';
import { Card, Badge } from '../../components/ui';
import { Building, DoorOpen, Calendar, Users, Settings, LayoutDashboard } from 'lucide-react';
import { cn } from '../../lib/utils';

export default function OrgLayout({ children }: { children: React.ReactNode }) {
  const user = getCurrentUser();
  const navigate = useNavigate();
  const location = useLocation();

  if (!user) {
    navigate('/login');
    return null;
  }

  const members = getMembersByUser(user.id);
  if (members.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <div className="text-5xl mb-4">🏢</div>
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Вы не являетесь участником организации</h2>
        <p className="text-gray-500 mb-4">Обратитесь к администратору для приглашения</p>
        <Link to="/dashboard" className="text-indigo-600 hover:text-indigo-700 font-medium">← Вернуться в кабинет</Link>
      </div>
    );
  }

  const member = members[0];
  const org = getOrgById(member.organizationId);
  if (!org) return null;

  const { canManage } = canManageOrg(user, org.id);

  const navItems = [
    { to: '/org', icon: LayoutDashboard, label: 'Обзор', exact: true },
    { to: '/org/rooms', icon: DoorOpen, label: 'Помещения' },
    { to: '/org/bookings', icon: Calendar, label: 'Бронирования' },
    ...(canManage ? [{ to: '/org/employees', icon: Users, label: 'Сотрудники' }] : []),
    ...(member.role === 'OWNER' ? [{ to: '/org/settings', icon: Settings, label: 'Настройки' }] : []),
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Org header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center">
          <Building className="w-5 h-5 text-indigo-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900">{org.name}</h1>
          <p className="text-sm text-gray-500">Кабинет организации</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex gap-1 mb-8 overflow-x-auto pb-2 border-b border-gray-200">
        {navItems.map(item => {
          const isActive = item.exact ? location.pathname === item.to : location.pathname.startsWith(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                'flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-t-lg whitespace-nowrap transition-colors',
                isActive ? 'text-indigo-600 border-b-2 border-indigo-600 bg-indigo-50' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              )}
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {children}
    </div>
  );
}

// Dashboard
export function OrgDashboard() {
  const user = getCurrentUser();
  if (!user) return null;
  const members = getMembersByUser(user.id);
  const org = getOrgById(members[0].organizationId);
  if (!org) return null;

  const rooms = getRoomsByOrg(org.id);
  const bookings = getBookingsByOrg(org.id);
  const activeRooms = rooms.filter(r => r.status === 'ACTIVE');
  const pendingBookings = bookings.filter(b => b.status === 'PENDING');
  const awaitingPayment = bookings.filter(b => b.status === 'AWAITING_PAYMENT');

  const stats = [
    { label: 'Всего помещений', value: rooms.length, icon: DoorOpen, color: 'blue' },
    { label: 'Активных', value: activeRooms.length, icon: DoorOpen, color: 'green' },
    { label: 'Всего бронирований', value: bookings.length, icon: Calendar, color: 'purple' },
    { label: 'Ожидают подтверждения', value: pendingBookings.length, icon: Calendar, color: 'yellow' },
    { label: 'Ожидают оплату', value: awaitingPayment.length, icon: Calendar, color: 'orange' },
  ];

  const colorMap: Record<string, string> = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    purple: 'bg-purple-100 text-purple-600',
    yellow: 'bg-yellow-100 text-yellow-600',
    orange: 'bg-orange-100 text-orange-600',
  };

  return (
    <div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
        {stats.map(stat => (
          <Card key={stat.label} className="p-4">
            <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center mb-2', colorMap[stat.color])}>
              <stat.icon className="w-4 h-4" />
            </div>
            <div className="text-2xl font-bold text-gray-900">{stat.value}</div>
            <div className="text-xs text-gray-500">{stat.label}</div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-4">
          <h3 className="font-semibold text-gray-900 mb-3">Быстрые действия</h3>
          <div className="space-y-2">
            <Link to="/org/rooms" className="block p-3 rounded-lg hover:bg-gray-50 text-sm text-gray-700">📋 Управление помещениями</Link>
            <Link to="/org/bookings" className="block p-3 rounded-lg hover:bg-gray-50 text-sm text-gray-700">📅 Управление бронированиями</Link>
            <Link to="/org/employees" className="block p-3 rounded-lg hover:bg-gray-50 text-sm text-gray-700">👥 Управление сотрудниками</Link>
          </div>
        </Card>
        <Card className="p-4">
          <h3 className="font-semibold text-gray-900 mb-3">Последние бронирования</h3>
          {bookings.slice(0, 5).map(b => {
            const room = rooms.find(r => r.id === b.roomId);
            return (
              <Link key={b.id} to={`/org/bookings/${b.id}`} className="block p-2 rounded-lg hover:bg-gray-50 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-gray-900">{room?.name}</span>
                  <Badge variant={b.status === 'PENDING' ? 'yellow' : b.status === 'PAID' ? 'green' : 'gray'}>
                    {b.status === 'PENDING' ? 'Новая' : b.status}
                  </Badge>
                </div>
              </Link>
            );
          })}
        </Card>
      </div>
    </div>
  );
}
