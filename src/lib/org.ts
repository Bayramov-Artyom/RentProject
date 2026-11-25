import type { Organization, OrganizationMember, User } from '../types';
import { createOrganization, getMembersByUser } from './db';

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

export async function createOrgWithOwner(
  user: User,
  input: { name: string; description?: string; logo?: string },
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
    });
    setCurrentOrg(organization.id);
    return { success: true, organization };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : 'Не удалось создать организацию' };
  }
}
