import type { User, Room, OrganizationMember, Booking } from '../types';
import { getMemberByOrgAndUser, getMembersByUser } from './db';

export function canViewRoom(user: User | null, room: Room): boolean {
  if (room.visibility === 'PUBLIC') return true;
  if (room.visibility === 'EMPLOYEES_ONLY' || room.visibility === 'UNLISTED') {
    if (!user) return false;
    const member = getMemberByOrgAndUser(room.organizationId, user.id);
    return member !== undefined && member.status === 'ACTIVE';
  }
  return false;
}

export function canCreateBooking(user: User | null, room: Room): boolean {
  if (!user) return false;
  if (room.status !== 'ACTIVE') return false;
  return canViewRoom(user, room);
}

export function canManageBooking(user: User | null, booking: Booking): boolean {
  if (!user) return false;
  // User can manage their own bookings (cancel)
  if (booking.userId === user.id) return true;
  // Org admin/owner can manage bookings for their org
  const member = getMemberByOrgAndUser(booking.organizationId, user.id);
  if (member && (member.role === 'OWNER' || member.role === 'ADMIN')) return true;
  return false;
}

export function canManageOrg(user: User | null, orgId: string): { canManage: boolean; role?: string } {
  if (!user) return { canManage: false };
  const member = getMemberByOrgAndUser(orgId, user.id);
  if (!member || member.status !== 'ACTIVE') return { canManage: false };
  if (member.role === 'OWNER' || member.role === 'ADMIN') return { canManage: true, role: member.role };
  return { canManage: false };
}

export function isOrgOwner(user: User | null, orgId: string): boolean {
  if (!user) return false;
  const member = getMemberByOrgAndUser(orgId, user.id);
  return member !== undefined && member.role === 'OWNER' && member.status === 'ACTIVE';
}

export function getUserOrg(userId: string): OrganizationMember | null {
  const members = getMembersByUser(userId);
  return members.length > 0 ? members[0] : null;
}

export function getUserOrgRole(userId: string, orgId: string): string | null {
  const member = getMemberByOrgAndUser(orgId, userId);
  if (!member || member.status !== 'ACTIVE') return null;
  return member.role;
}
