import type { Organization, OrganizationMember, User } from '../types';
import { createOrganization, getMe, userMemberships, getOrganizations } from './db';
import { isSiteAdmin } from './permissions';

const CURRENT_ORG_KEY = 'rentslot_org';

function adminMembership(userId: string, orgId: string): OrganizationMember {
  return {
    id: `site-admin-view:${orgId}`,
    organizationId: orgId,
    userId,
    role: 'OWNER',
    status: 'ACTIVE',
    invitedAt: new Date(0).toISOString(),
    joinedAt: new Date(0).toISOString(),
  };
}

// Пользователь может состоять в нескольких организациях — кабинет показывает выбранную.
// Суперадмин площадки может открыть кабинет любой организации без membership.
export function currentMember(userId: string): OrganizationMember | null {
  const members = userMemberships(userId);
  const savedOrgId = localStorage.getItem(CURRENT_ORG_KEY);
  const me = getMe();

  if (isSiteAdmin(me) && me?.id === userId) {
    const orgs = getOrganizations();
    if (orgs.length === 0) return members[0] || null;
    const preferredId = savedOrgId && orgs.some((org) => org.id === savedOrgId)
      ? savedOrgId
      : (members[0]?.organizationId || orgs[0].id);
    const real = members.find((m) => m.organizationId === preferredId);
    return real || adminMembership(userId, preferredId);
  }

  if (members.length === 0) return null;
  return members.find((m) => m.organizationId === savedOrgId) || members[0];
}

export function setCurrentOrg(orgId: string): void {
  localStorage.setItem(CURRENT_ORG_KEY, orgId);
}

export function orgOptions(userId: string): { value: string; label: string }[] {
  const me = getMe();
  if (isSiteAdmin(me) && me?.id === userId) {
    return getOrganizations()
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name, 'ru'))
      .map((org) => ({ value: org.id, label: org.name }));
  }
  return userMemberships(userId).map((m) => {
    const org = getOrganizations().find((o) => o.id === m.organizationId);
    return { value: m.organizationId, label: org?.name || 'Организация' };
  });
}

export async function createOwnedOrg(
  user: User,
  input: { name: string; description?: string; logo?: string; entityType?: User['entityType'] },
): Promise<{ success: boolean; error?: string; organization?: Organization }> {
  const name = input.name.trim();
  if (name.length < 2) {
    return { success: false, error: 'Название организации должно содержать минимум 2 символа' };
  }

  try {
    const organization = await createOrganization({
      name,
      description: input.description?.trim() || undefined,
      logo: input.logo?.trim() || undefined,
      entityType: input.entityType || user.entityType,
    });
    setCurrentOrg(organization.id);
    return { success: true, organization };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Не удалось создать организацию' };
  }
}
