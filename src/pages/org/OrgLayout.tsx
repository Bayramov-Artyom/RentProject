import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { currentUser } from '../../lib/auth';
import { getOrgById, orgRooms, orgBookings } from '../../lib/db';
import { canEditBookings, canEditStaff, canEditOrg, canEditRooms, isSiteAdmin } from '../../lib/permissions';
import { currentMember, orgOptions, setCurrentOrg } from '../../lib/org';
import { Card, Badge, Select } from '../../components/ui';
import { BOOKING_STATUS_LABELS, ENTITY_TYPE_LABELS, ORG_ROLE_LABELS } from '../../types';
import { ArrowRight, Plus } from 'lucide-react';

import { cn } from '../../lib/utils';

export default function OrgLayout({ children }: { children: React.ReactNode }) {
  const user = currentUser();
  const navigate = useNavigate();
  const location = useLocation();
  const [, setRefresh] = React.useState(0);

  if (!user) { navigate('/login'); return null; }
  const siteAdmin = isSiteAdmin(user);
  const member = currentMember(user.id);
  if (!member) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center animate-fade-in">
        <h2 className="text-xl font-bold text-[#0f1729] mb-2">Вы не являетесь участником организации</h2>
        <p className="text-[#64748b] mb-6">Попросите администратора организации пригласить вас или создайте свою организацию</p>
        <div className="flex gap-4 justify-center items-center">
          <Link to="/org/new" className="btn-gold px-6 py-2.5 text-sm inline-flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> Создать организацию
          </Link>
          <Link to="/dashboard" className="text-[#1e3a5f] hover:text-[#d6c093] font-semibold transition-colors">← Вернуться в кабинет</Link>
        </div>
      </div>
    );
  }

  const org = getOrgById(member.organizationId);
  if (!org) return null;

  const switchOptions = orgOptions(user.id);
  const handleSwitchOrg = (orgId: string) => {
    setCurrentOrg(orgId);
    setRefresh(r => r + 1);
    navigate('/org');
  };
  const canEmployees = canEditStaff(user, org.id);
  const canSettings = canEditOrg(user, org.id);
  const isSyntheticAdminView = siteAdmin && member.id.startsWith('site-admin-view:');

  const navItems = [
    { to: '/org', label: 'Обзор', exact: true },
    { to: '/org/rooms', label: 'Помещения' },
    { to: '/org/bookings', label: 'Бронирования' },
    ...(canEmployees ? [{ to: '/org/employees', label: 'Сотрудники' }] : []),
    ...(canSettings ? [{ to: '/org/settings', label: 'Настройки' }] : []),
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 animate-fade-in-up">
        <div>
          <h1 className="text-2xl font-bold text-[#0f1729]">{org.name}</h1>
          <p className="text-sm text-[#94a3b8]">
            {[
              isSyntheticAdminView ? 'Суперадмин площадки' : ORG_ROLE_LABELS[member.role],
              ENTITY_TYPE_LABELS[org.entityType],
              org.trusted ? 'Проверенная' : null,
            ].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {switchOptions.length > 1 && (
            <div className="w-56">
              <Select options={switchOptions} value={org.id} onChange={e => handleSwitchOrg(e.target.value)} />
            </div>
          )}
          {!siteAdmin && member.role !== 'ADMIN' && (
            <Link to="/org/new" className="flex items-center gap-1.5 text-sm font-medium text-[#1e3a5f] hover:text-[#d6c093] transition-colors whitespace-nowrap">
              <Plus className="w-4 h-4" /> Новая организация
            </Link>
          )}
          {siteAdmin && (
            <Link to="/admin" className="text-sm font-medium text-[#1e3a5f] hover:text-[#d6c093] transition-colors whitespace-nowrap">
              ← Админ площадки
            </Link>
          )}
        </div>
      </div>

      <nav className="flex gap-1 mb-8 overflow-x-auto pb-1 animate-fade-in-up stagger-2">
        {navItems.map(item => {
          const isActive = item.exact ? location.pathname === item.to : location.pathname.startsWith(item.to) && location.pathname !== '/org';
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                'px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors duration-200',
                isActive
                  ? 'bg-[var(--btn-bg)] text-[var(--btn-fg)] border border-[var(--btn-border)]'
                  : 'text-[#64748b] hover:text-[#0f1729] hover:bg-[#f4f1ea]'
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div key={org.id} className="animate-fade-in-up stagger-3">{children}</div>
    </div>
  );
}

export function OrgDashboard() {
  const user = currentUser();
  if (!user) return null;
  const member = currentMember(user.id);
  const org = member ? getOrgById(member.organizationId) : undefined;
  if (!org) return null;

  const rooms = orgRooms(org.id);
  const bookings = orgBookings(org.id);
  const activeRooms = rooms.filter((r: any) => r.status === 'ACTIVE');
  const pendingBookings = bookings.filter((b: any) => b.status === 'PENDING');
  const awaitingPayment = bookings.filter((b: any) => b.status === 'AWAITING_PAYMENT');

  const stats = [
    { label: 'Всего помещений', value: rooms.length },
    { label: 'Активных', value: activeRooms.length },
    { label: 'Бронирований', value: bookings.length },
    { label: 'Ожидают подтверждения', value: pendingBookings.length },
    { label: 'Ожидают оплату', value: awaitingPayment.length },
  ];

  return (
    <div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-10">
        {stats.map((stat, i) => (
          <div key={stat.label} className={`card-premium p-4 animate-fade-in-up stagger-${i + 1}`}>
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
              ...(canEditRooms(user, org.id) ? [{ to: '/org/rooms', label: 'Управление помещениями' }] : [{ to: '/org/rooms', label: 'Список помещений' }]),
              ...(canEditBookings(user, org.id) ? [{ to: '/org/bookings', label: 'Управление бронированиями' }] : []),
              ...(canEditStaff(user, org.id) ? [{ to: '/org/employees', label: 'Управление сотрудниками' }] : []),
            ].map(item => (
              <Link key={item.to} to={item.to} className="flex items-center gap-3 p-3 hover:bg-[#faf8f3] transition-colors group">
                <span className="text-sm font-medium text-[#475569] group-hover:text-[#0f1729] transition-colors">{item.label}</span>
                <ArrowRight className="w-4 h-4 text-[#cbd5e1] group-hover:text-[#d6c093] ml-auto transition-all group-hover:translate-x-0.5" />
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
              <Link key={b.id} to={`/org/bookings/${b.id}`} className="flex items-center justify-between p-2.5 hover:bg-[#faf8f3] transition-colors group">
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
