import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { getCurrentUser } from '../../lib/auth';
import { getMembersByUser, getOrgById, getRoomsByOrg, getBookingsByOrg } from '../../lib/db';
import { canManageOrg } from '../../lib/permissions';
import { getCurrentMembership, setCurrentOrg } from '../../lib/org';
import { Card, Badge, Select } from '../../components/ui';
import { BOOKING_STATUS_LABELS, ORG_ROLE_LABELS } from '../../types';
import { Building, DoorOpen, Calendar, Users, Settings, LayoutDashboard, ArrowRight, TrendingUp, Plus } from 'lucide-react';
import { cn } from '../../lib/utils';

export default function OrgLayout({ children }: { children: React.ReactNode }) {
  const user = getCurrentUser();
  const navigate = useNavigate();
  const location = useLocation();
  const [, setRefresh] = React.useState(0);

  if (!user) { navigate('/login'); return null; }
  const members = getMembersByUser(user.id);
  const member = getCurrentMembership(user.id);
  if (!member) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center animate-fade-in">
        <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-[#f4f1ea] to-[#e8e4dc] flex items-center justify-center">
          <Building className="w-8 h-8 text-[#94a3b8]" />
        </div>
        <h2 className="text-xl font-bold text-[#0f1729] mb-2">Вы не являетесь участником организации</h2>
        <p className="text-[#64748b] mb-6">Попросите администратора организации пригласить вас или создайте свою организацию</p>
        <div className="flex gap-4 justify-center items-center">
          <Link to="/org/new" className="btn-gold px-6 py-2.5 rounded-lg text-sm inline-flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> Создать организацию
          </Link>
          <Link to="/dashboard" className="text-[#1e3a5f] hover:text-[#d4a853] font-semibold transition-colors">← Вернуться в кабинет</Link>
        </div>
      </div>
    );
  }

  const org = getOrgById(member.organizationId);
  if (!org) return null;

  const orgOptions = members.map(m => ({ value: m.organizationId, label: getOrgById(m.organizationId)?.name || 'Организация' }));
  const handleSwitchOrg = (orgId: string) => {
    setCurrentOrg(orgId);
    setRefresh(r => r + 1);
    navigate('/org');
  };
  const { canManage } = canManageOrg(user, org.id);

  const navItems = [
    { to: '/org', icon: LayoutDashboard, label: 'Обзор', exact: true },
    { to: '/org/rooms', icon: DoorOpen, label: 'Помещения' },
    { to: '/org/bookings', icon: Calendar, label: 'Бронирования' },
    ...(canManage ? [{ to: '/org/employees', icon: Users, label: 'Сотрудники' }] : []),
    ...(member.role === 'OWNER' ? [{ to: '/org/settings', icon: Settings, label: 'Настройки' }] : []),
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      {/* Org header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 animate-fade-in-up">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#0f1729] to-[#1e3a5f] flex items-center justify-center shadow-lg shadow-[#0f1729]/10">
            <Building className="w-6 h-6 text-[#d4a853]" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#0f1729]">{org.name}</h1>
            <p className="text-sm text-[#94a3b8]">Кабинет организации · {ORG_ROLE_LABELS[member.role]}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {members.length > 1 && (
            <div className="w-56">
              <Select options={orgOptions} value={org.id} onChange={e => handleSwitchOrg(e.target.value)} />
            </div>
          )}
          <Link to="/org/new" className="flex items-center gap-1.5 text-sm font-medium text-[#1e3a5f] hover:text-[#d4a853] transition-colors whitespace-nowrap">
            <Plus className="w-4 h-4" /> Новая организация
          </Link>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex gap-1 mb-8 overflow-x-auto pb-1 animate-fade-in-up stagger-2">
        {navItems.map(item => {
          const isActive = item.exact ? location.pathname === item.to : location.pathname.startsWith(item.to) && location.pathname !== '/org';
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                'flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg whitespace-nowrap transition-all duration-300',
                isActive
                  ? 'bg-gradient-to-r from-[#0f1729] to-[#1e3a5f] text-white shadow-md shadow-[#0f1729]/10'
                  : 'text-[#64748b] hover:text-[#0f1729] hover:bg-[#f4f1ea]'
              )}
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* key пересоздаёт страницу при смене организации */}
      <div key={org.id} className="animate-fade-in-up stagger-3">{children}</div>
    </div>
  );
}

// Dashboard
export function OrgDashboard() {
  const user = getCurrentUser();
  if (!user) return null;
  const member = getCurrentMembership(user.id);
  const org = member ? getOrgById(member.organizationId) : undefined;
  if (!org) return null;

  const rooms = getRoomsByOrg(org.id);
  const bookings = getBookingsByOrg(org.id);
  const activeRooms = rooms.filter((r: any) => r.status === 'ACTIVE');
  const pendingBookings = bookings.filter((b: any) => b.status === 'PENDING');
  const awaitingPayment = bookings.filter((b: any) => b.status === 'AWAITING_PAYMENT');

  const stats = [
    { label: 'Всего помещений', value: rooms.length, icon: DoorOpen, gradient: 'from-sky-500 to-blue-600', bg: 'from-sky-50 to-blue-50' },
    { label: 'Активных', value: activeRooms.length, icon: DoorOpen, gradient: 'from-emerald-500 to-teal-600', bg: 'from-emerald-50 to-teal-50' },
    { label: 'Бронирований', value: bookings.length, icon: Calendar, gradient: 'from-violet-500 to-purple-600', bg: 'from-violet-50 to-purple-50' },
    { label: 'Ожидают подтверждения', value: pendingBookings.length, icon: TrendingUp, gradient: 'from-amber-500 to-orange-600', bg: 'from-amber-50 to-orange-50' },
    { label: 'Ожидают оплату', value: awaitingPayment.length, icon: Calendar, gradient: 'from-rose-500 to-red-600', bg: 'from-rose-50 to-red-50' },
  ];

  return (
    <div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-10">
        {stats.map((stat, i) => (
          <div key={stat.label} className={`card-premium rounded-xl p-4 animate-fade-in-up stagger-${i + 1}`}>
            <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${stat.gradient} flex items-center justify-center mb-3 shadow-sm`}>
              <stat.icon className="w-4 h-4 text-white" />
            </div>
            <div className="text-2xl font-bold text-[#0f1729]">{stat.value}</div>
            <div className="text-[11px] text-[#94a3b8] font-medium mt-0.5">{stat.label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-6" premium>
          <div className="accent-line mb-3" />
          <h3 className="font-bold text-[#0f1729] mb-4">Быстрые действия</h3>
          <div className="space-y-1">
            {[
              { to: '/org/rooms', icon: '📋', label: 'Управление помещениями' },
              { to: '/org/bookings', icon: '📅', label: 'Управление бронированиями' },
              { to: '/org/employees', icon: '👥', label: 'Управление сотрудниками' },
            ].map(item => (
              <Link key={item.to} to={item.to} className="flex items-center gap-3 p-3 rounded-lg hover:bg-[#faf8f3] transition-all group">
                <span className="text-lg">{item.icon}</span>
                <span className="text-sm font-medium text-[#475569] group-hover:text-[#0f1729] transition-colors">{item.label}</span>
                <ArrowRight className="w-4 h-4 text-[#cbd5e1] group-hover:text-[#d4a853] ml-auto transition-all group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        </Card>
        <Card className="p-6" premium>
          <div className="accent-line mb-3" />
          <h3 className="font-bold text-[#0f1729] mb-4">Последние бронирования</h3>
          {bookings.slice(0, 5).map((b: any) => {
            const room = rooms.find((r: any) => r.id === b.roomId);
            return (
              <Link key={b.id} to={`/org/bookings/${b.id}`} className="flex items-center justify-between p-2.5 rounded-lg hover:bg-[#faf8f3] transition-all group">
                <span className="text-sm font-medium text-[#475569] group-hover:text-[#0f1729] transition-colors">{room?.name}</span>
                <Badge variant={b.status === 'PENDING' ? 'yellow' : b.status === 'PAID' ? 'green' : b.status === 'AWAITING_PAYMENT' ? 'orange' : 'gray'}>
                  {BOOKING_STATUS_LABELS[b.status as keyof typeof BOOKING_STATUS_LABELS]}
                </Badge>
              </Link>
            );
          })}
          {bookings.length === 0 && <p className="text-sm text-[#94a3b8]">Нет бронирований</p>}
        </Card>
      </div>
    </div>
  );
}
