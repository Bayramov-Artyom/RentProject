import type { User, Room, Booking } from '../types';
import { orgMember } from './db';

export function isSiteAdmin(user: User | null): boolean {
  return Boolean(user && user.role === 'GLOBAL_ADMIN');
}

export function canSeeRoom(user: User | null, room: Room): boolean {
  if (isSiteAdmin(user)) return true;
  if (room.visibility === 'PUBLIC') return true;
  if (room.visibility === 'EMPLOYEES_ONLY' || room.visibility === 'UNLISTED') {
    if (!user) return false;
    const member = orgMember(room.organizationId, user.id);
    return member !== undefined && member.status === 'ACTIVE';
  }
  return false;
}

export function canBook(user: User | null, room: Room): boolean {
  if (!user) return false;
  if (room.status !== 'ACTIVE') return false;
  if (isSiteAdmin(user)) return canSeeRoom(user, room);
  return canSeeRoom(user, room);
}

export function canEditBooking(user: User | null, booking: Booking): boolean {
  if (!user) return false;
  if (isSiteAdmin(user)) return true;
  if (booking.userId === user.id) return true;
  return canEditBookings(user, booking.organizationId);
}

/** Владелец, админ орг. или суперадмин площадки: заявки, чат */
export function canEditBookings(user: User | null, orgId: string): boolean {
  if (!user) return false;
  if (isSiteAdmin(user)) return true;
  const member = orgMember(orgId, user.id);
  return Boolean(member && member.status === 'ACTIVE' && (member.role === 'OWNER' || member.role === 'ADMIN'));
}

/** Владелец орг. или суперадмин: карточки помещений */
export function canEditRooms(user: User | null, orgId: string): boolean {
  if (isSiteAdmin(user)) return true;
  return isOrgOwner(user, orgId);
}

export function canEditStaff(user: User | null, orgId: string): boolean {
  if (isSiteAdmin(user)) return true;
  return isOrgOwner(user, orgId);
}

/** Настройки организации */
export function canEditOrg(user: User | null, orgId: string): boolean {
  if (isSiteAdmin(user)) return true;
  return isOrgOwner(user, orgId);
}

/** @deprecated используйте canEditRooms / canEditBookings */
export function canEditOrgLegacy(user: User | null, orgId: string): { canManage: boolean; role?: string } {
  if (!user) return { canManage: false };
  if (isSiteAdmin(user)) return { canManage: true, role: 'SITE_ADMIN' };
  const member = orgMember(orgId, user.id);
  if (!member || member.status !== 'ACTIVE') return { canManage: false };
  if (member.role === 'OWNER' || member.role === 'ADMIN') return { canManage: true, role: member.role };
  return { canManage: false };
}

export function isOrgOwner(user: User | null, orgId: string): boolean {
  if (!user) return false;
  // Суперадмин площадки имеет все права владельца в любой организации
  if (isSiteAdmin(user)) return true;
  const member = orgMember(orgId, user.id);
  return member !== undefined && member.role === 'OWNER' && member.status === 'ACTIVE';
}

export function getUserOrgRole(userId: string, orgId: string): string | null {
  const member = orgMember(orgId, userId);
  if (!member || member.status !== 'ACTIVE') return null;
  return member.role;
}
