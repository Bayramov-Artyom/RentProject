import React from 'react';
import { getCurrentUser } from '../../lib/auth';
import { getMembersByUser, getOrgById, getMembersByOrg, getUserById, createMember, updateMember, deleteMember, getUserByEmail } from '../../lib/db';
import { isOrgOwner, canManageOrg } from '../../lib/permissions';
import { Card, Badge, Button, Input, Select, Modal } from '../../components/ui';
import { ORG_ROLE_LABELS } from '../../types';
import type { OrgRole } from '../../types';
import { UserPlus, Shield, Trash2 } from 'lucide-react';

export default function OrgEmployeesPage() {
  const user = getCurrentUser();
  const [showInvite, setShowInvite] = React.useState(false);
  const [inviteEmail, setInviteEmail] = React.useState('');
  const [inviteRole, setInviteRole] = React.useState<OrgRole>('EMPLOYEE');
  const [error, setError] = React.useState('');
  const [, setRefresh] = React.useState(0);

  if (!user) return null;
  const members = getMembersByUser(user.id);
  const org = getOrgById(members[0].organizationId);
  if (!org) return null;
  const { canManage } = canManageOrg(user, org.id);
  const isOwner = isOrgOwner(user, org.id);

  if (!canManage) {
    return <div className="text-center py-12 text-gray-500">У вас нет доступа к управлению сотрудниками</div>;
  }

  const orgMembers = getMembersByOrg(org.id);

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const existingUser = getUserByEmail(inviteEmail);
    if (!existingUser) {
      setError('Пользователь с таким email не найден. Пользователь должен сначала зарегистрироваться.');
      return;
    }
    const existingMember = orgMembers.find(m => m.userId === existingUser.id);
    if (existingMember) {
      setError('Этот пользователь уже является участником организации');
      return;
    }
    createMember({
      organizationId: org.id,
      userId: existingUser.id,
      role: inviteRole,
      invitedAt: new Date().toISOString(),
      joinedAt: new Date().toISOString(),
      status: 'ACTIVE',
    });
    setShowInvite(false);
    setInviteEmail('');
    setRefresh(r => r + 1);
  };

  const handleChangeRole = (memberId: string, newRole: OrgRole) => {
    updateMember(memberId, { role: newRole });
    setRefresh(r => r + 1);
  };

  const handleBlock = (memberId: string) => {
    updateMember(memberId, { status: 'BLOCKED' });
    setRefresh(r => r + 1);
  };

  const handleUnblock = (memberId: string) => {
    updateMember(memberId, { status: 'ACTIVE' });
    setRefresh(r => r + 1);
  };

  const handleDelete = (memberId: string) => {
    deleteMember(memberId);
    setRefresh(r => r + 1);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-gray-900">Сотрудники ({orgMembers.length})</h2>
        <Button onClick={() => setShowInvite(true)}>
          <UserPlus className="w-4 h-4 mr-1" /> Пригласить
        </Button>
      </div>

      <div className="space-y-3">
        {orgMembers.map(member => {
          const memberUser = getUserById(member.userId);
          if (!memberUser) return null;
          const isThisOwner = member.role === 'OWNER';
          return (
            <Card key={member.id} className="p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-gray-900">{memberUser.name}</span>
                    <Badge variant={member.status === 'ACTIVE' ? 'green' : member.status === 'BLOCKED' ? 'red' : 'yellow'}>
                      {member.status === 'ACTIVE' ? 'Активен' : member.status === 'BLOCKED' ? 'Заблокирован' : 'Приглашён'}
                    </Badge>
                  </div>
                  <div className="text-sm text-gray-500">{memberUser.email}</div>
                </div>
                <div className="flex items-center gap-2">
                  {isOwner && !isThisOwner && (
                    <Select
                      options={Object.entries(ORG_ROLE_LABELS).map(([v, l]) => ({ value: v, label: l }))}
                      value={member.role}
                      onChange={e => handleChangeRole(member.id, e.target.value as OrgRole)}
                      className="w-40"
                    />
                  )}
                  {!isThisOwner && (
                    <Badge variant="blue">
                      <Shield className="w-3 h-3 mr-1" />
                      {ORG_ROLE_LABELS[member.role]}
                    </Badge>
                  )}
                  {isOwner && !isThisOwner && (
                    <>
                      {member.status === 'ACTIVE' ? (
                        <button onClick={() => handleBlock(member.id)} className="text-sm text-orange-600 hover:text-orange-700">
                          Заблокировать
                        </button>
                      ) : (
                        <button onClick={() => handleUnblock(member.id)} className="text-sm text-green-600 hover:text-green-700">
                          Разблокировать
                        </button>
                      )}
                      <button onClick={() => handleDelete(member.id)} className="text-red-500 hover:text-red-600">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Modal isOpen={showInvite} onClose={() => setShowInvite(false)} title="Пригласить сотрудника">
        <form onSubmit={handleInvite} className="space-y-4">
          <Input
            label="Email пользователя"
            type="email"
            value={inviteEmail}
            onChange={e => setInviteEmail(e.target.value)}
            placeholder="user@example.com"
            required
          />
          <Select
            label="Роль"
            options={Object.entries(ORG_ROLE_LABELS).map(([v, l]) => ({ value: v, label: l }))}
            value={inviteRole}
            onChange={e => setInviteRole(e.target.value as OrgRole)}
          />
          {error && <div className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</div>}
          <div className="flex gap-3 justify-end">
            <Button type="button" variant="secondary" onClick={() => setShowInvite(false)}>Отмена</Button>
            <Button type="submit">Пригласить</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
