import type { Organization, OrganizationMember, User } from '../types';
import { createMember, createOrganization, getMembersByUser, getOrganizations } from './db';
import { generateSlug } from './utils';

const CURRENT_ORG_KEY = 'rent_current_org';

// Пользователь может состоять в нескольких организациях — кабинет показывает выбранную.
export function getCurrentMembership(userId: string): OrganizationMember | null {
  const members = getMembersByUser(userId);
  if (members.length === 0) return null;
  const savedOrgId = localStorage.getItem(CURRENT_ORG_KEY);
  return members.find(m => m.organizationId === savedOrgId) || members[0];
}

export function setCurrentOrg(orgId: string): void {
  localStorage.setItem(CURRENT_ORG_KEY, orgId);
}

export function createOrgWithOwner(
  user: User,
  input: { name: string; description?: string; logo?: string },
): { success: boolean; error?: string; organization?: Organization } {
  const name = input.name.trim();
  if (name.length < 2) {
    return { success: false, error: 'Название организации должно содержать минимум 2 символа' };
  }

  const orgs = getOrganizations();
  if (orgs.some(o => o.name.toLowerCase() === name.toLowerCase())) {
    return { success: false, error: 'Организация с таким названием уже существует' };
  }

  const baseSlug = generateSlug(name) || 'org';
  let slug = baseSlug;
  for (let i = 2; orgs.some(o => o.slug === slug); i++) slug = `${baseSlug}-${i}`;

  const organization = createOrganization({
    name,
    slug,
    description: input.description?.trim() || undefined,
    logo: input.logo?.trim() || undefined,
    ownerId: user.id,
  });

  const now = new Date().toISOString();
  createMember({ organizationId: organization.id, userId: user.id, role: 'OWNER', invitedAt: now, joinedAt: now, status: 'ACTIVE' });
  setCurrentOrg(organization.id);

  return { success: true, organization };
}
